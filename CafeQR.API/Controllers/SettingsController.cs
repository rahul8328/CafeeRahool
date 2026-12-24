
using CafeQR.API.Data;
using CafeQR.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Globalization;

namespace CafeQR.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Owner")]
public class SettingsController(
	CafeDbContext db,
	ILogger<SettingsController> logger) : ControllerBase
{
	[HttpGet]
	public async Task<IActionResult> GetSettings()
	{
		try
		{
			var settings = await db.CafeSettings
				.FirstOrDefaultAsync();

			if (settings == null)
			{
				settings = new CafeSettings();
				db.CafeSettings.Add(settings);
				await db.SaveChangesAsync();
			}

			return Ok(settings);
		}
		catch (Exception ex)
		{
			logger.LogError(ex, "Error loading cafe settings.");

			return StatusCode(500, new
			{
				message = ex.Message,
				detail = ex.InnerException?.Message
			});
		}
	}

	[HttpPut]
	public async Task<IActionResult> UpdateSettings(
		UpdateCafeSettingsRequest request)
	{
		try
		{
			if (!TimeOnly.TryParseExact(
				request.OpeningTime, "HH:mm",
				CultureInfo.InvariantCulture,
				DateTimeStyles.None, out _))
				return BadRequest(new { message = "Invalid opening time." });

			if (!TimeOnly.TryParseExact(
				request.ClosingTime, "HH:mm",
				CultureInfo.InvariantCulture,
				DateTimeStyles.None, out _))
				return BadRequest(new { message = "Invalid closing time." });

			var settings = await db.CafeSettings
				.FirstOrDefaultAsync();

			if (settings == null)
			{
				settings = new CafeSettings();
				db.CafeSettings.Add(settings);
			}

			settings.CafeName = request.CafeName.Trim();
			settings.PhoneNumber = request.PhoneNumber?.Trim() ?? "";
			settings.Email = request.Email?.Trim() ?? "";
			settings.Address = request.Address?.Trim() ?? "";
			settings.OpeningTime = request.OpeningTime;
			settings.ClosingTime = request.ClosingTime;
			settings.GstNumber = request.GstNumber?.Trim() ?? "";
			settings.InvoicePrefix = request.InvoicePrefix.Trim();
			settings.ReceiptFooter = request.ReceiptFooter?.Trim() ?? "";

			await db.SaveChangesAsync();

			return Ok(new
			{
				message = "Cafe settings saved successfully.",
				settings
			});
		}
		catch (Exception ex)
		{
			logger.LogError(ex, "Error saving cafe settings.");

			return StatusCode(500, new
			{
				message = ex.Message,
				detail = ex.InnerException?.Message
			});
		}
	}
}

public class UpdateCafeSettingsRequest
{
	[Required, MaxLength(120)]
	public string CafeName { get; set; } = "";

	[MaxLength(20)]
	public string? PhoneNumber { get; set; }

	[EmailAddress, MaxLength(150)]
	public string? Email { get; set; }

	[MaxLength(500)]
	public string? Address { get; set; }

	[Required, RegularExpression(@"^([01]\d|2[0-3]):[0-5]\d$")]
	public string OpeningTime { get; set; } = "09:00";

	[Required, RegularExpression(@"^([01]\d|2[0-3]):[0-5]\d$")]
	public string ClosingTime { get; set; } = "22:00";

	[MaxLength(30)]
	public string? GstNumber { get; set; }

	[Required, MaxLength(20)]
	public string InvoicePrefix { get; set; } = "INV";

	[MaxLength(300)]
	public string? ReceiptFooter { get; set; }
}
