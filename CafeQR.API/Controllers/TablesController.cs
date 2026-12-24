
using CafeQR.API.Data;
using CafeQR.API.DTOs;
using CafeQR.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CafeQR.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TablesController(CafeDbContext db) : ControllerBase
{
	// OWNER ONLY: Get all tables.
	[Authorize(Roles = "Owner")]
	[HttpGet]
	public async Task<IActionResult> GetAll()
	{
		var tables = await db.CafeTables
			.AsNoTracking()
			.OrderBy(x => x.Id)
			.Select(x => new
			{
				x.Id,
				x.TableNumber,
				x.QrToken,
				x.IsActive
			})
			.ToListAsync();

		return Ok(tables);
	}

	// PUBLIC: Validate customer QR.
	[AllowAnonymous]
	[HttpGet("validate/{token}")]
	public async Task<IActionResult> Validate(string token)
	{
		var table = await db.CafeTables
			.AsNoTracking()
			.FirstOrDefaultAsync(x =>
				x.QrToken == token &&
				x.IsActive);

		if (table == null)
		{
			return NotFound(new
			{
				message = "Invalid or inactive table QR."
			});
		}

		return Ok(new
		{
			table.Id,
			table.TableNumber,
			table.QrToken
		});
	}

	// OWNER ONLY: Create a table.
	[Authorize(Roles = "Owner")]
	[HttpPost]
	public async Task<IActionResult> Create(CreateTableRequest request)
	{
		var tableNumber = (request.TableNumber ?? "").Trim();

		if (string.IsNullOrWhiteSpace(tableNumber))
		{
			return BadRequest(new
			{
				message = "Table number is required."
			});
		}

		if (tableNumber.Length > 50)
		{
			return BadRequest(new
			{
				message = "Table number cannot exceed 50 characters."
			});
		}

		var duplicate = await db.CafeTables
			.AnyAsync(x => x.TableNumber == tableNumber);

		if (duplicate)
		{
			return BadRequest(new
			{
				message = $"Table '{tableNumber}' already exists."
			});
		}

		var table = new CafeTable
		{
			TableNumber = tableNumber,
			QrToken = Guid.NewGuid().ToString("N"),
			IsActive = request.IsActive
		};

		db.CafeTables.Add(table)

		;
		await db.SaveChangesAsync();

		return Ok(new
		{
			table.Id,
			table.TableNumber,
			table.QrToken,
			table.IsActive
		});
	}

	// OWNER ONLY: Activate or deactivate.
	[Authorize(Roles = "Owner")]
	[HttpPatch("{id:int}/status")]
	public async Task<IActionResult> SetActive(
		int id,
		ToggleTableRequest request)
	{
		var table = await db.CafeTables
			.FirstOrDefaultAsync(x => x.Id == id);

		if (table == null)
		{
			return NotFound(new
			{
				message = "Table not found."
			});
		}

		table.IsActive = request.IsActive;

		await db.SaveChangesAsync();

		return Ok(new
		{
			table.Id,
			table.TableNumber,
			table.QrToken,
			table.IsActive
		});
	}

	// OWNER ONLY: Regenerate QR token.
	[Authorize(Roles = "Owner")]
	[HttpPost("{id:int}/rotate-token")]
	public async Task<IActionResult> RotateToken(int id)
	{
		var table = await db.CafeTables
			.FirstOrDefaultAsync(x => x.Id == id);

		if (table == null)
		{
			return NotFound(new
			{
				message = "Table not found."
			});
		}

		table.QrToken = Guid.NewGuid().ToString("N");

		await db.SaveChangesAsync();

		return Ok(new
		{
			table.Id,
			table.TableNumber,
			table.QrToken,
			table.IsActive
		});
	}
}
