
using CafeQR.API.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Controllers
builder.Services.AddControllers();

// Database
builder.Services.AddDbContext<CafeDbContext>(options =>
	options.UseSqlServer(
		builder.Configuration.GetConnectionString("CafeConnection")
	)
);

// CORS: allow laptop and phone-accessible React frontend.
builder.Services.AddCors(options =>
{
	options.AddPolicy("AllowReactApp", policy =>
	{
		policy
			.WithOrigins(
				"http://localhost:5173",
				"http://192.168.1.3:5173",
				"http://192.168.1.39:5173"
			)
			.AllowAnyHeader()
			.AllowAnyMethod();
	});
});

// JWT configuration
var jwtKey = builder.Configuration["Jwt:Key"]
	?? throw new InvalidOperationException("JWT key is missing.");

var jwtIssuer = builder.Configuration["Jwt:Issuer"]
	?? throw new InvalidOperationException("JWT issuer is missing.");

var jwtAudience = builder.Configuration["Jwt:Audience"]
	?? throw new InvalidOperationException("JWT audience is missing.");

builder.Services
	.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
	.AddJwtBearer(options =>
	{
		options.MapInboundClaims = false;

		options.TokenValidationParameters = new TokenValidationParameters
		{
			ValidateIssuerSigningKey = true,
			IssuerSigningKey = new SymmetricSecurityKey(
				Encoding.UTF8.GetBytes(jwtKey)
			),

			ValidateIssuer = true,
			ValidIssuer = jwtIssuer,

			ValidateAudience = true,
			ValidAudience = jwtAudience,

			ValidateLifetime = true,
			ClockSkew = TimeSpan.FromMinutes(5),

			RoleClaimType = "role",
			NameClaimType = "sub"
		};
	});

builder.Services.AddAuthorization();

var app = builder.Build();

// Database migration and seed data.
using (var scope = app.Services.CreateScope())
{
	var db = scope.ServiceProvider.GetRequiredService<CafeDbContext>();

	await db.Database.MigrateAsync();
	await SeedData.InitializeAsync(db);
}

// Middleware
if (!app.Environment.IsDevelopment())
{
	app.UseHttpsRedirection();
}

app.UseCors("AllowReactApp");

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
