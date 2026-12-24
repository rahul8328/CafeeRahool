
using CafeQR.API.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CafeQR.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Owner")]
public class ReportsController(CafeDbContext db) : ControllerBase
{
	private static readonly TimeSpan IndiaOffset =
		TimeSpan.FromHours(5.5);

	private static bool TryGetDateRange(
		DateTime? from,
		DateTime? to,
		out DateTime fromDate,
		out DateTime toDate,
		out DateTime fromUtc,
		out DateTime endExclusiveUtc,
		out string error)
	{
		var todayIndia = DateTime.UtcNow
			.Add(IndiaOffset)
			.Date;

		fromDate = (from ?? todayIndia).Date;
		toDate = (to ?? todayIndia).Date;

		fromUtc = DateTime.SpecifyKind(
			fromDate.Subtract(IndiaOffset),
			DateTimeKind.Utc);

		endExclusiveUtc = DateTime.SpecifyKind(
			toDate.AddDays(1).Subtract(IndiaOffset),
			DateTimeKind.Utc);

		error = "";

		if (fromDate > toDate)
		{
			error = "The start date cannot be after the end date.";
			return false;
		}

		if ((toDate - fromDate).TotalDays > 366)
		{
			error = "Date range cannot exceed 366 days.";
			return false;
		}

		return true;
	}

	// GET: api/reports/summary?from=2026-12-01&to=2026-12-22
	[HttpGet("summary")]
	public async Task<IActionResult> GetSummary(
		[FromQuery] DateTime? from,
		[FromQuery] DateTime? to)
	{
		if (!TryGetDateRange(
			from,
			to,
			out var fromDate,
			out var toDate,
			out var fromUtc,
			out var endExclusiveUtc,
			out var error))
		{
			return BadRequest(new { message = error });
		}

		var orders = await db.Orders
			.AsNoTracking()
			.Where(x =>
				x.CreatedAt >= fromUtc &&
				x.CreatedAt < endExclusiveUtc)
			.Select(x => new
			{
				x.Id,
				x.OrderNumber,
				x.CreatedAt,
				x.TotalAmount,
				x.PaymentStatus,
				x.Status,
				x.CafeTableId,

				Items = x.Items.Select(i => new
				{
					i.ItemName,
					i.Quantity,
					i.Subtotal
				}).ToList()
			})
			.ToListAsync();

		var validOrders = orders
			.Where(x => !string.Equals(
				x.Status,
				"Cancelled",
				StringComparison.OrdinalIgnoreCase))
			.ToList();

		var paidOrders = validOrders
			.Where(x => string.Equals(
				x.PaymentStatus,
				"Paid",
				StringComparison.OrdinalIgnoreCase))
			.ToList();

		var unpaidOrders = validOrders
			.Where(x => string.Equals(
				x.PaymentStatus,
				"Unpaid",
				StringComparison.OrdinalIgnoreCase))
			.ToList();

		var bestSellingItems = validOrders
			.SelectMany(x => x.Items)
			.GroupBy(x => x.ItemName)
			.Select(g => new
			{
				ItemName = g.Key,
				QuantitySold = g.Sum(x => x.Quantity),
				SalesAmount = g.Sum(x => x.Subtotal)
			})
			.OrderByDescending(x => x.QuantitySold)
			.ToList();

		var dailySales = validOrders
			.GroupBy(x => x.CreatedAt
				.Add(IndiaOffset)
				.Date)
			.OrderBy(g => g.Key)
			.Select(g => new
			{
				Date = g.Key.ToString("yyyy-MM-dd"),
				Orders = g.Count(),
				Revenue = g.Sum(x => x.TotalAmount),
				PaidAmount = g
					.Where(x => string.Equals(
						x.PaymentStatus,
						"Paid",
						StringComparison.OrdinalIgnoreCase))
					.Sum(x => x.TotalAmount)
			})
			.ToList();

		return Ok(new
		{
			FromDate = fromDate.ToString("yyyy-MM-dd"),
			ToDate = toDate.ToString("yyyy-MM-dd"),

			TotalOrders = orders.Count,

			CancelledOrders = orders.Count(x =>
				string.Equals(
					x.Status,
					"Cancelled",
					StringComparison.OrdinalIgnoreCase)),

			CompletedOrders = orders.Count(x =>
				string.Equals(
					x.Status,
					"Completed",
					StringComparison.OrdinalIgnoreCase)),

			CustomerOrders = orders.Count(x =>
				x.CafeTableId != null),

			CounterOrders = orders.Count(x =>
				x.CafeTableId == null),

			GrossSales = validOrders.Sum(x => x.TotalAmount),

			PaidOrders = paidOrders.Count,
			PaidAmount = paidOrders.Sum(x => x.TotalAmount),

			UnpaidOrders = unpaidOrders.Count,
			UnpaidAmount = unpaidOrders.Sum(x => x.TotalAmount),

			BestSellingItems = bestSellingItems,

			DailySales = dailySales
		});
	}

	// GET: api/reports/orders?from=2026-12-01&to=2026-12-22
	[HttpGet("orders")]
	public async Task<IActionResult> GetOrders(
		[FromQuery] DateTime? from,
		[FromQuery] DateTime? to)
	{
		if (!TryGetDateRange(
			from,
			to,
			out _,
			out _,
			out var fromUtc,
			out var endExclusiveUtc,
			out var error))
		{
			return BadRequest(new { message = error });
		}

		var orders = await db.Orders
			.AsNoTracking()
			.Include(x => x.CafeTable)
			.Include(x => x.Items)
			.Where(x =>
				x.CreatedAt >= fromUtc &&
				x.CreatedAt < endExclusiveUtc)
			.OrderByDescending(x => x.CreatedAt)
			.Select(x => new
			{
				x.Id,
				x.OrderNumber,
				x.InvoiceNumber,
				x.CreatedAt,
				x.Status,
				x.PaymentMethod,
				x.PaymentStatus,
				x.TotalAmount,

				OrderType = x.CafeTableId == null
					? "Counter"
					: "Customer",

				Table = x.CafeTable != null
					? x.CafeTable.TableNumber
					: "Counter",

				Items = x.Items.Select(i => new
				{
					i.ItemName,
					i.UnitPrice,
					i.Quantity,
					i.Subtotal
				})
			})
			.ToListAsync();

		return Ok(orders);
	}
}
