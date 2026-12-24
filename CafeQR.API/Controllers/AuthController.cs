
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace CafeQR.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController(IConfiguration configuration) : ControllerBase
{
	[HttpPost("login")]
	public IActionResult Login(OwnerLoginRequest request)
	{
		var ownerEmail = configuration["Owner:Email"];
		var ownerPassword = configuration["Owner:Password"];
		var jwtKey = configuration["Jwt:Key"];
		var issuer = configuration["Jwt:Issuer"];
		var audience = configuration["Jwt:Audience"];

		if (string.IsNullOrWhiteSpace(ownerEmail) ||
			string.IsNullOrWhiteSpace(ownerPassword) ||
			string.IsNullOrWhiteSpace(jwtKey) ||
			string.IsNullOrWhiteSpace(issuer) ||
			string.IsNullOrWhiteSpace(audience))
		{
			return StatusCode(500, new
			{
				message = "Authentication configuration is incomplete."
			});
		}

		if (Encoding.UTF8.GetByteCount(jwtKey) < 32)
		{
			return StatusCode(500, new
			{
				message = "JWT key must contain at least 32 bytes."
			});
		}

		var emailMatches = string.Equals(
			request.Email?.Trim(),
			ownerEmail,
			StringComparison.OrdinalIgnoreCase);

		var suppliedPassword = Encoding.UTF8.GetBytes(request.Password ?? "");
		var configuredPassword = Encoding.UTF8.GetBytes(ownerPassword);

		var passwordMatches =
			suppliedPassword.Length == configuredPassword.Length &&
			CryptographicOperations.FixedTimeEquals(
				suppliedPassword,
				configuredPassword);

		if (!emailMatches || !passwordMatches)
		{
			return Unauthorized(new
			{
				message = "Invalid email or password."
			});
		}

		var claims = new[]
		{
			new Claim(JwtRegisteredClaimNames.Sub, ownerEmail),
			new Claim(JwtRegisteredClaimNames.Email, ownerEmail),
			new Claim("role", "Owner")
		};

		var key = new SymmetricSecurityKey(
			Encoding.UTF8.GetBytes(jwtKey));

		var credentials = new SigningCredentials(
			key,
			SecurityAlgorithms.HmacSha256);

		var expires = DateTime.UtcNow.AddHours(8);

		var token = new JwtSecurityToken(
			issuer: issuer,
			audience: audience,
			claims: claims,
			expires: expires,
			signingCredentials: credentials);

		return Ok(new
		{
			message = "Login successful.",
			token = new JwtSecurityTokenHandler().WriteToken(token),
			expiresAt = expires,
			email = ownerEmail
		});
	}
}

public class OwnerLoginRequest
{
	public string Email { get; set; } = "";
	public string Password { get; set; } = "";
}
