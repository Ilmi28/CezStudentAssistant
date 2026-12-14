
using CezStudentAssistant.AI;
using CezStudentAssistant.API.Consts;
using CezStudentAssistant.API.Endpoints;
using CezStudentAssistant.API.Hubs;
using CezStudentAssistant.API.Services;
using CezStudentAssistant.Application;
using CezStudentAssistant.Application.Exceptions;
using CezStudentAssistant.Application.Interfaces.Services;
using CezStudentAssistant.Application.Responses;
using CezStudentAssistant.Cez;
using CezStudentAssistant.Infrastructure;
using CezStudentAssistant.Infrastructure.Persistence.Data;
using CezStudentAssistant.Infrastructure.Settings;
using Hangfire;
using Hangfire.Dashboard;
using Hangfire.PostgreSql;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Security.Cryptography;
using System.Text;

namespace CezStudentAssistant.API;

public class Program
{
    public static void Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        ConfigureServices(builder);

        var app = builder.Build();

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Database.Migrate();
        }

        ConfigureMiddleware(app);
        MapEndpoints(app);
        ConfigureRecurringJobs(app);

        app.Run();
    }

    private static void ConfigureRecurringJobs(WebApplication app)
    {
        var cronSchedule = app.Configuration["CezSync:CronSchedule"]
            ?? throw new InvalidOperationException("Configuration 'CezSync:CronSchedule' is missing or empty.");

        using var scope = app.Services.CreateScope();
        var recurringJobManager = scope.ServiceProvider.GetRequiredService<IRecurringJobManager>();
        recurringJobManager.AddOrUpdate<ICezService>(
            "sync-stale-cez-courses",
            service => service.SyncStaleCezCoursesAsync(CancellationToken.None),
            cronSchedule);
    }

    private static void ConfigureServices(WebApplicationBuilder builder)
    {
        builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSettings.SectionName));

        builder.Services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            var jwtSettings = builder.Configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>().Validate();
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtSettings.Issuer,
                ValidAudience = jwtSettings.Audience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.Secret))
            };
            options.Events = new JwtBearerEvents
            {
                OnMessageReceived = context =>
                {
                    var accessToken = context.Request.Query["access_token"];
                    var path = context.HttpContext.Request.Path;
                    if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/sync-hub"))
                    {
                        context.Token = accessToken;
                    }
                    else
                    {
                        context.Token = context.Request.Cookies["accessToken"];
                    }
                    return Task.CompletedTask;
                },
                OnChallenge = async context =>
                {
                    context.HandleResponse();
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    context.Response.ContentType = "application/json";

                    var response = new UnauthorizedResponse(MessageConsts.NotAuthenticated);

                    await context.Response.WriteAsJsonAsync(response);
                },
                OnForbidden = async context =>
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    context.Response.ContentType = "application/json";

                    var response = new ForbiddenResponse(MessageConsts.Forbidden);

                    await context.Response.WriteAsJsonAsync(response);
                }
            };
        });

        builder.Services.AddCors(options =>
        {
            options.AddPolicy("CorsPolicy", policy =>
            {
                policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
                      .AllowAnyHeader()
                      .AllowAnyMethod()
                      .AllowCredentials();
            });
        });

        builder.Services.AddAuthorization();

        builder.Services.AddEndpointsApiExplorer();
        builder.Services.AddSwaggerGen();
        builder.Services.AddHttpContextAccessor();
        builder.Services.AddApplication();
        builder.Services.AddInstrastructure(builder.Configuration, builder.Environment.IsDevelopment());
        builder.Services.AddCez(builder.Configuration);
        builder.Services.AddAI(builder.Configuration);
        builder.Services.AddSignalR();

        builder.Services.AddScoped<IJobNotificationService, SignalRJobNotificationService>();

        var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Connection string 'DefaultConnection' is missing or empty.");
        builder.Services.AddHangfire(configuration => configuration
            .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
            .UseSimpleAssemblyNameTypeSerializer()
            .UseRecommendedSerializerSettings()
            .UsePostgreSqlStorage(options =>
            {
                options.UseNpgsqlConnection(connectionString);
            }));
        builder.Services.AddHangfireServer();
    }

    private static void MapEndpoints(WebApplication app)
    {
        app.MapAuthEndpoints();
        app.MapUserEndpoints();
        app.MapCezEndpoints();
        app.MapCourseEndpoints();
        app.MapQuizEndpoints();
        app.MapFlashcardEndpoints();
        app.MapChatEndpoints();
        app.MapHub<CezSyncNotificationHub>("/sync-hub");
    }

    private static void ConfigureMiddleware(WebApplication app)
    {
        app.UseExceptionHandler(appBuilder =>
        {
            appBuilder.Run(async context =>
            {
                var exceptionFeature = context.Features.Get<IExceptionHandlerFeature>();
                var exception = exceptionFeature?.Error;

                ApiResponse apiResponse = exception switch
                {
                    AppException appException => appException switch
                    {
                        NotFoundException => new NotFoundResponse(appException.Message),
                        ConflictException => new ConflictResponse(appException.Message),
                        ApiValidationException validationException => new ValidationResponse(validationException.Message, validationException.Errors),
                        BadGatewayException => new BadGatewayResponse(appException.Message),
                        UnauthorizedException => new UnauthorizedResponse(appException.Message),
                        ForbiddenException => new ForbiddenResponse(appException.Message),
                        BadRequestException => new BadRequestResponse(appException.Message),
                        _ => new ServerErrorResponse(appException.Message)
                    },

                    _ => new ServerErrorResponse()
                };

                context.Response.StatusCode = (int)apiResponse.StatusCode;
                await context.Response.WriteAsJsonAsync((object)apiResponse);
            });
        });

        if (app.Environment.IsDevelopment())
        {
            app.UseSwagger();
            app.UseSwaggerUI();
            app.UseHangfireDashboard("/hangfire", new DashboardOptions
            {
                Authorization = [new AllowAllDashboardAuthorizationFilter()]
            });
        }
        else
        {
            // Outside development the dashboard sits behind the reverse proxy, so it is mounted
            // only when a password is configured, and then read-only: it is there to look at what
            // the jobs did, not to requeue or delete them from a browser.
            var dashboardPassword = app.Configuration["Hangfire:DashboardPassword"];

            if (!string.IsNullOrWhiteSpace(dashboardPassword))
            {
                var dashboardUser = app.Configuration["Hangfire:DashboardUser"] ?? "admin";

                app.UseHangfireDashboard("/hangfire", new DashboardOptions
                {
                    Authorization = [new BasicAuthDashboardAuthorizationFilter(dashboardUser, dashboardPassword)],
                    IsReadOnlyFunc = _ => true
                });
            }
        }

        app.UseHttpsRedirection();

        app.UseCors("CorsPolicy");

        app.UseAuthentication();
        app.UseAuthorization();
    }
}

sealed class AllowAllDashboardAuthorizationFilter : IDashboardAuthorizationFilter
{
    public bool Authorize(DashboardContext context) => true;
}

sealed class BasicAuthDashboardAuthorizationFilter(string user, string password) : IDashboardAuthorizationFilter
{
    public bool Authorize(DashboardContext context)
    {
        var httpContext = context.GetHttpContext();
        var header = httpContext.Request.Headers.Authorization.ToString();

        if (header.StartsWith("Basic ", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                var decoded = Encoding.UTF8.GetString(Convert.FromBase64String(header["Basic ".Length..].Trim()));
                var separator = decoded.IndexOf(':');

                if (separator > 0
                    && AreEqual(decoded[..separator], user)
                    && AreEqual(decoded[(separator + 1)..], password))
                {
                    return true;
                }
            }
            catch (FormatException)
            {
                // Not valid base64; fall through to the challenge below.
            }
        }

        httpContext.Response.StatusCode = StatusCodes.Status401Unauthorized;
        httpContext.Response.Headers.WWWAuthenticate = "Basic realm=\"Hangfire\"";
        return false;
    }

    // Compared in fixed time so that a wrong password cannot be narrowed down by timing.
    private static bool AreEqual(string left, string right) =>
        CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(left),
            Encoding.UTF8.GetBytes(right));
}
