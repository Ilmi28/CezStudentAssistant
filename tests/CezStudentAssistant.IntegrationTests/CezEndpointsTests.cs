using CezStudentAssistant.Application.Commands.Auth;
using CezStudentAssistant.Application.Commands.Cez;
using CezStudentAssistant.Application.Dtos.Cez;
using CezStudentAssistant.Application.Requests.Cez;
using CezStudentAssistant.Application.Responses;
using CezStudentAssistant.Application.Responses.Cez;
using CezStudentAssistant.Domain.Entities;
using CezStudentAssistant.Application.Enums;
using System.IO;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace CezStudentAssistant.IntegrationTests;

public class CezEndpointsTests
{
    private CustomWebApplicationFactory _factory = null!;
    private HttpClient _client = null!;
    private readonly JsonSerializerOptions _jsonOptions = new() { PropertyNameCaseInsensitive = true };

    [OneTimeSetUp]
    public void OneTimeSetUp()
    {
        _factory = new CustomWebApplicationFactory();
        _client = _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = true
        });
    }

    [SetUp]
    public void SetUp()
    {
        _factory.ResetDatabase();
    }

    [OneTimeTearDown]
    public void OneTimeTearDown()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    [Test]
    [Order(1)]
    public async Task GetCezStatus_ShouldReturn200WithStatus_WhenAuthenticated()
    {
        // Arrange
        var username = "statususer";
        var password = "Password123!";
        await RegisterAndLogin(username, password);

        // Act
        var response = await _client.GetAsync("/cez/status");

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var content = await response.Content.ReadFromJsonAsync<ApiResponse<CezStatusDto>>(_jsonOptions);
        content.Should().NotBeNull();
        content!.Success.Should().BeTrue();
        content.Data.Should().NotBeNull();
        content.Data!.IsConnected.Should().BeFalse();
    }

    [Test]
    public async Task SyncCourses_ShouldSyncCourses_WhenUserExists()
    {
        // Arrange
        var username = "testuser";
        var password = "Password123!";
        await RegisterAndLogin(username, password);
        
        var userId = await GetCurrentUserIdFromDb(username);
        await LinkCezUser(userId, 12345);

        var incomingCourses = new List<CezCourse>
        {
            new CezCourse { ExternalId = 201, DisplayName = "Data Structures" },
            new CezCourse { ExternalId = 202, DisplayName = "Algorithms" }
        };

        _factory.CezApiClientMock.GetUserCourses(Arg.Is<CezUserRequest>(r => r.UserId == 12345))
            .Returns(new CezGetUserCoursesResponse
            {
                Success = true,
                Data = incomingCourses
            });

        // Act
        var response = await _client.PostAsync("/cez/sync-courses", null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var content = await response.Content.ReadFromJsonAsync<ApiResponse>(_jsonOptions);
        content!.Success.Should().BeTrue();

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CezStudentAssistant.Infrastructure.Persistence.Data.AppDbContext>();
        
        var user = await db.Users
            .Include(u => u.Courses)
            .FirstOrDefaultAsync(u => u.Id == userId);

        user.Should().NotBeNull();
        user!.Courses.Should().HaveCount(2);
        user.Courses.Should().Contain(c => c.CezExternalId == 201 && c.Name == "Data Structures");
        user.Courses.Should().Contain(c => c.CezExternalId == 202 && c.Name == "Algorithms");
    }

    [Test]
    public async Task SyncCourses_ShouldReturnUnauthorized_WhenNotLoggedIn()
    {
        // Arrange - use a fresh client without cookies
        var unauthorizedClient = _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            HandleCookies = false
        });

        // Act
        var response = await unauthorizedClient.PostAsync("/cez/sync-courses", null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task SyncCourses_ShouldReturnBadRequest_WhenCezApiReturnsError()
    {
        // Arrange
        var username = "erroruser";
        await RegisterAndLogin(username, "Password123!");
        var userId = await GetCurrentUserIdFromDb(username);
        await LinkCezUser(userId, 54321);

        _factory.CezApiClientMock.GetUserCourses(Arg.Any<CezUserRequest>())
            .Returns(new CezGetUserCoursesResponse
            {
                Success = false,
                Message = "External API Error"
            });

        // Act
        var response = await _client.PostAsync("/cez/sync-courses", null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var content = await response.Content.ReadFromJsonAsync<ApiResponse>(_jsonOptions);
        content!.Success.Should().BeFalse();
    }

    private async Task RegisterAndLogin(string username, string password)
    {
        var registerResponse = await _client.PostAsJsonAsync("/auth/register", new RegisterUserCommand(username, $"{username}@example.com", password));
        registerResponse.EnsureSuccessStatusCode();

        var loginResponse = await _client.PostAsJsonAsync("/auth/login", new LoginUserCommand(username, password));
        loginResponse.EnsureSuccessStatusCode();
    }

    private async Task<Guid> GetCurrentUserIdFromDb(string username)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CezStudentAssistant.Infrastructure.Persistence.Data.AppDbContext>();
        var user = await db.Users.FirstAsync(u => u.UserName == username);
        return user.Id;
    }

    private async Task LinkCezUser(Guid userId, long externalUserId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CezStudentAssistant.Infrastructure.Persistence.Data.AppDbContext>();

        var cezUser = new CezUser
        {
            UserId = userId,
            Token = "test-token",
            PrivateToken = "test-private-token",
            ExternalUserId = externalUserId,
            FullName = "Test User"
        };

        await db.CezUsers.AddAsync(cezUser);
        await db.SaveChangesAsync();
    }

    [Test]
    public async Task SyncCourses_ShouldSyncCourseContent_WhenContentsExist()
    {
        // Arrange
        var username = "contentsyncuser";
        var password = "Password123!";
        await RegisterAndLogin(username, password);
        
        var userId = await GetCurrentUserIdFromDb(username);
        await LinkCezUser(userId, 12345);

        var incomingCourses = new List<CezCourse>
        {
            new CezCourse { ExternalId = 301, DisplayName = "Advanced Database Systems" }
        };

        _factory.CezApiClientMock.GetUserCourses(Arg.Is<CezUserRequest>(r => r.UserId == 12345))
            .Returns(new CezGetUserCoursesResponse
            {
                Success = true,
                Data = incomingCourses
            });

        var timeCreated = new DateTime(2026, 1, 1, 12, 0, 0, DateTimeKind.Utc);
        var timeModified = new DateTime(2026, 1, 1, 13, 0, 0, DateTimeKind.Utc);
        var courseContents = new List<CezCourseContent>
        {
            new CezCourseContent
            {
                FileName = "syllabus.pdf",
                Type = CezResourceType.File,
                MimeType = "application/pdf",
                FileUrl = "https://cez.test/files/syllabus.pdf",
                ModuleId = 999,
                TimeCreated = timeCreated,
                TimeModified = timeModified
            }
        };

        _factory.CezApiClientMock.GetCourseContent(Arg.Is<CezCourseRequest>(r => r.CourseId == 301))
            .Returns(new CezCourseContentResponse
            {
                Success = true,
                Data = courseContents
            });

        var fileStream = new MemoryStream(new byte[] { 4, 5, 6 });
        _factory.CezApiClientMock.DownloadCezFile(Arg.Is<CezFileRequest>(r => r.FileUrl == "https://cez.test/files/syllabus.pdf"))
            .Returns(fileStream);

        // Act
        var response = await _client.PostAsync("/cez/sync-courses", null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        // Verify the database has the course
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CezStudentAssistant.Infrastructure.Persistence.Data.AppDbContext>();

        var course = await db.Courses
            .FirstOrDefaultAsync(c => c.CezExternalId == 301);
        course.Should().NotBeNull();

        // Verify the database has the CezResource
        var resource = await db.Set<Resource>()
            .FirstOrDefaultAsync(r => r.CourseId == course!.Id);
        resource.Should().NotBeNull();
        resource!.DisplayName.Should().Be("syllabus.pdf");
        resource.MimeType.Should().Be("application/pdf");
        resource.CezLastModified.Should().Be(timeModified);

        // Verify file actually exists in the Azurite blob storage
        var blobServiceClient = scope.ServiceProvider.GetRequiredService<Azure.Storage.Blobs.BlobServiceClient>();
        var containerClient = blobServiceClient.GetBlobContainerClient("course-files");
        var blobs = new List<string>();
        await foreach (var blob in containerClient.GetBlobsAsync())
        {
            blobs.Add(blob.Name);
        }
        blobs.Should().Contain(name => name.StartsWith($"{course!.Id}/999_") && name.EndsWith(".pdf"));

        // Download and verify content of the uploaded blob
        var resourceName = blobs.First(name => name.StartsWith($"{course!.Id}/999_") && name.EndsWith(".pdf"));
        var blobClient = containerClient.GetBlobClient(resourceName);
        using var downloadStream = new MemoryStream();
        await blobClient.DownloadToAsync(downloadStream);
        var uploadedBytes = downloadStream.ToArray();
        uploadedBytes.Should().Equal(new byte[] { 4, 5, 6 });
    }

    [Test]
    public async Task SyncCourses_ShouldUpdateCourseContent_WhenResourceExistsWithDifferentModifiedTime()
    {
        // Arrange
        var username = "updateuser";
        var password = "Password123!";
        await RegisterAndLogin(username, password);
        
        var userId = await GetCurrentUserIdFromDb(username);
        await LinkCezUser(userId, 12345);

        var incomingCourses = new List<CezCourse>
        {
            new CezCourse { ExternalId = 401, DisplayName = "Compiler Design" }
        };

        _factory.CezApiClientMock.GetUserCourses(Arg.Is<CezUserRequest>(r => r.UserId == 12345))
            .Returns(new CezGetUserCoursesResponse
            {
                Success = true,
                Data = incomingCourses
            });

        // Insert the course and the old version of the resource to the database first
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CezStudentAssistant.Infrastructure.Persistence.Data.AppDbContext>();
            var course = new Course
            {
                CezExternalId = 401,
                Name = "Compiler Design",
                Type = CezStudentAssistant.Domain.Enums.CourseType.Cez
            };
            db.Courses.Add(course);
            await db.SaveChangesAsync();

            // Created timestamp determines the content name: e.g. 1767272400
            var timeCreated = new DateTime(2026, 1, 1, 12, 0, 0, DateTimeKind.Utc);
            var contentName = $"888_{((DateTimeOffset)timeCreated).ToUnixTimeSeconds()}_syllabus_v2.pdf";
            var oldResource = new Resource
            {
                CourseId = course.Id,
                Name = contentName,
                DisplayName = "syllabus_v1.pdf",
                MimeType = "application/pdf",
                CezLastModified = new DateTime(2026, 1, 1, 12, 0, 0, DateTimeKind.Utc)
            };
            db.Set<Resource>().Add(oldResource);
            await db.SaveChangesAsync();
        }

        // Mock incoming Cez API responses with the updated file modification time
        var newTimeModified = new DateTime(2026, 1, 2, 12, 0, 0, DateTimeKind.Utc);
        var courseContents = new List<CezCourseContent>
        {
            new CezCourseContent
            {
                FileName = "syllabus_v2.pdf",
                Type = CezResourceType.File,
                MimeType = "application/pdf",
                FileUrl = "https://cez.test/files/syllabus.pdf",
                ModuleId = 888,
                TimeCreated = new DateTime(2026, 1, 1, 12, 0, 0, DateTimeKind.Utc), // determines the same contentName
                TimeModified = newTimeModified // triggers the update
            }
        };

        _factory.CezApiClientMock.GetCourseContent(Arg.Is<CezCourseRequest>(r => r.CourseId == 401))
            .Returns(new CezCourseContentResponse
            {
                Success = true,
                Data = courseContents
            });

        var fileStream = new MemoryStream(new byte[] { 10, 11, 12 });
        _factory.CezApiClientMock.DownloadCezFile(Arg.Is<CezFileRequest>(r => r.FileUrl == "https://cez.test/files/syllabus.pdf"))
            .Returns(fileStream);

        // Act
        var response = await _client.PostAsync("/cez/sync-courses", null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.OK);

        // Verify the database has the updated CezResource
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CezStudentAssistant.Infrastructure.Persistence.Data.AppDbContext>();
            var course = await db.Courses.FirstAsync(c => c.CezExternalId == 401);
            
            var resource = await db.Set<Resource>()
                .FirstOrDefaultAsync(r => r.CourseId == course.Id);
            resource.Should().NotBeNull();
            resource!.DisplayName.Should().Be("syllabus_v2.pdf");
            resource.CezLastModified.Should().Be(newTimeModified);

            // Verify file actually exists and was updated in Azurite blob storage
            var blobServiceClient = scope.ServiceProvider.GetRequiredService<Azure.Storage.Blobs.BlobServiceClient>();
            var containerClient = blobServiceClient.GetBlobContainerClient("course-files");
            
            var blobClient = containerClient.GetBlobClient($"{course.Id}/{resource.Name}");
            using var downloadStream = new MemoryStream();
            await blobClient.DownloadToAsync(downloadStream);
            var uploadedBytes = downloadStream.ToArray();
            uploadedBytes.Should().Equal(new byte[] { 10, 11, 12 });
        }
    }

    [Test]
    public async Task ConnectCez_ShouldConnectUser_WhenNotAlreadyConnected()
    {
        // Arrange
        var username = "connectuser";
        var password = "Password123!";
        await RegisterAndLogin(username, password);
        var userId = await GetCurrentUserIdFromDb(username);

        _factory.CezApiClientMock.LoginToCez(Arg.Is<CezLoginRequest>(r => r.UserName == "cezuser"))
            .Returns(new CezLoginResponse { Success = true, Data = new CezTokens { Token = "token123", PrivateToken = "pt123" } });

        _factory.CezApiClientMock.GetUser(Arg.Is<CezGetUserRequest>(r => r.Token == "token123"))
            .Returns(new CezGetUserResponse { Success = true, Data = new CezSiteInfo { UserName = "cezuser", FullName = "CEZ Connect User", ExternalUserId = 9988 } });

        // Act
        var response = await _client.PostAsJsonAsync("/cez/connect", new ConnectCezCommand("cezuser", "cezpass"));

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var content = await response.Content.ReadFromJsonAsync<ApiResponse>(_jsonOptions);
        content.Should().NotBeNull();
        content!.Success.Should().BeTrue();

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CezStudentAssistant.Infrastructure.Persistence.Data.AppDbContext>();
        var cezUser = await db.CezUsers.FirstOrDefaultAsync(cu => cu.UserId == userId);
        cezUser.Should().NotBeNull();
        cezUser!.ExternalUserId.Should().Be(9988);
    }

    [Test]
    public async Task ConnectCez_ShouldReturnConflict_WhenAlreadyConnected()
    {
        // Arrange
        var username = "alreadyconnecteduser";
        var password = "Password123!";
        await RegisterAndLogin(username, password);
        var userId = await GetCurrentUserIdFromDb(username);
        await LinkCezUser(userId, 777);

        // Act
        var response = await _client.PostAsJsonAsync("/cez/connect", new ConnectCezCommand("cezuser", "cezpass"));

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Test]
    public async Task DisconnectCez_ShouldDisconnectUser_WhenConnectedAndHasPassword()
    {
        // Arrange
        var username = "disconnectuser";
        var password = "Password123!";
        await RegisterAndLogin(username, password);
        var userId = await GetCurrentUserIdFromDb(username);
        await LinkCezUser(userId, 888);

        // Act
        var response = await _client.PostAsync("/cez/disconnect", null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var content = await response.Content.ReadFromJsonAsync<ApiResponse>(_jsonOptions);
        content.Should().NotBeNull();
        content!.Success.Should().BeTrue();

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CezStudentAssistant.Infrastructure.Persistence.Data.AppDbContext>();
        var cezUser = await db.CezUsers.FirstOrDefaultAsync(cu => cu.UserId == userId);
        cezUser.Should().NotBeNull();
        cezUser!.IsDisabled.Should().BeTrue();
    }

    [Test]
    public async Task DisconnectCez_ShouldReturnBadRequest_WhenPureCezAccountHasNoPassword()
    {
        // Arrange
        var username = "purecezuser";
        _factory.CezApiClientMock.LoginToCez(Arg.Is<CezLoginRequest>(r => r.UserName == username))
            .Returns(new CezLoginResponse
            {
                Success = true,
                Data = new CezTokens { Token = "puretoken", PrivateToken = "purept" }
            });
        _factory.CezApiClientMock.GetUser(Arg.Any<CezGetUserRequest>())
            .Returns(new CezGetUserResponse
            {
                Success = true,
                Data = new CezSiteInfo { UserName = username, FullName = "Pure CEZ User", ExternalUserId = 555 }
            });
        _factory.CezApiClientMock.GetUserCourses(Arg.Any<CezUserRequest>())
            .Returns(new CezGetUserCoursesResponse
            {
                Success = true,
                Data = new List<CezCourse>()
            });

        // Log in via CEZ endpoint to obtain session cookies for a pure CEZ user
        var loginResponse = await _client.PostAsJsonAsync("/auth/login-cez", new CezStudentAssistant.Application.Commands.Auth.LoginWithCezCommand(username, "password"));
        loginResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        // Act
        var response = await _client.PostAsync("/cez/disconnect", null);

        // Assert
        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var content = await response.Content.ReadFromJsonAsync<ApiResponse>(_jsonOptions);
        content.Should().NotBeNull();
        content!.Success.Should().BeFalse();
    }
}
