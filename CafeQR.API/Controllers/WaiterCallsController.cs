using CafeQR.API.Data;
using CafeQR.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CafeQR.API.Controllers;

[ApiController]
[Route("api/waiter-calls")]
public class WaiterCallsController : ControllerBase
{
	private readonly CafeDbContext _db;

	public WaiterCallsController(CafeDbContext db)
	{
		_db = db;
	}

	public record CreateWaiterCallRequest(string TableToken);

	[HttpPost]
	[AllowAnonymous]
	public async Task<IActionResult> Create([FromBody] CreateWaiterCallRequest request)
	{
		if (string.IsNullOrWhiteSpace(request.TableToken))
			return BadRequest(new { message = "Table token is required." });

		// Replace QrToken below with the exact property name on Models/CafeTable.cs (e.g. QrToken, Code, TokenHash)
		var table = await _db.CafeTables
			.FirstOrDefaultAsync(t => t.IsActive && t.QrToken == request.TableToken);

		if (table is null)
			return NotFound(new { message = "Invalid or inactive table QR code." });

		var existing = await _db.WaiterCalls
			.Where(c => c.CafeTableId == table.Id && c.Status == "Pending")
			.OrderByDescending(c => c.CreatedAt)
			.FirstOrDefaultAsync();

		if (existing is not null)
			return Ok(existing);

		var call = new WaiterCall
		{
			CafeTableId = table.Id,
			TableNumber = table.TableNumber,
			Status = "Pending",
			CreatedAt = DateTime.UtcNow
		};

		_db.WaiterCalls.Add(call);
		await _db.SaveChangesAsync();

		return Ok(call);
	}

	[HttpGet("active")]
	[Authorize]
	public async Task<IActionResult> GetActive()
	{
		var calls = await _db.WaiterCalls
			.Where(c => c.Status == "Pending")
			.OrderByDescending(c => c.CreatedAt)
			.ToListAsync();

		return Ok(calls);
	}

	[HttpPatch("{id:int}/resolve")]
	[Authorize]
	public async Task<IActionResult> Resolve(int id)
	{
		var call = await _db.WaiterCalls.FindAsync(id);
		if (call is null) return NotFound();

		call.Status = "Resolved";
		call.ResolvedAt = DateTime.UtcNow;
		await _db.SaveChangesAsync();

		return Ok(call);
	}
}