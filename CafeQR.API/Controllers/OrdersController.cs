
using CafeQR.API.Data;
using CafeQR.API.DTOs;
using CafeQR.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;

namespace CafeQR.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class OrdersController(CafeDbContext db) : ControllerBase
{
	private static readonly Dictionary<string, string[]> AllowedTransitions =
		new(StringComparer.OrdinalIgnoreCase)
		{
			["Pending"] = ["Accepted", "Cancelled"],
			["Accepted"] = ["Preparing", "Cancelled"],
			["Preparing"] = ["Completed", "Cancelled"],
			["Completed"] = [],
			["Cancelled"] = []
		};

	// PUBLIC: Customer QR ordering.
	[AllowAnonymous]
	[HttpPost]
	public async Task<IActionResult> Create(CreateOrderRequest request)
	{
		if (request.Items == null || request.Items.Count == 0)
			return BadRequest(new { message = "Please add at least one item." });

		if (string.IsNullOrWhiteSpace(request.TableToken))
			return BadRequest(new { message = "A valid table QR token is required." });

		if (request.Items.Any(x => x.Quantity < 1 || x.Quantity > 20))
			return BadRequest(new { message = "Each item quantity must be between 1 and 20." });

		if (request.Items.GroupBy(x => x.MenuItemId).Any(g => g.Count() > 1))
			return BadRequest(new { message = "Duplicate menu items are not allowed." });

		var table = await db.CafeTables.FirstOrDefaultAsync(x =>
			x.QrToken == request.TableToken && x.IsActive);

		if (table == null)
			return BadRequest(new { message = "Invalid or inactive table QR code." });

		var ids = request.Items.Select(x => x.MenuItemId).ToList();

		var menuItems = await db.MenuItems
			.Where(x => ids.Contains(x.Id) && x.IsAvailable)
			.ToDictionaryAsync(x => x.Id);

		if (menuItems.Count != ids.Count)
			return BadRequest(new { message = "One or more menu items are unavailable." });

		var order = new Order
		{
			CafeTableId = table.Id,
			PaymentMethod = "Cash",
			PaymentStatus = "Unpaid",
			Status = "Pending"
		};

		foreach (var line in request.Items)
		{
			var item = menuItems[line.MenuItemId];
			var subtotal = item.Price * line.Quantity;

			order.Items.Add(new OrderItem
			{
				MenuItemId = item.Id,
				ItemName = item.Name,
				UnitPrice = item.Price,
				Quantity = line.Quantity,
				Subtotal = subtotal
			});

			order.TotalAmount += subtotal;
		}

		db.Orders.Add(order);
		await db.SaveChangesAsync();

		return CreatedAtAction(nameof(GetById), new { id = order.Id }, new
		{
			order.Id,
			order.OrderNumber,
			order.TotalAmount,
			order.Status,
			order.PaymentMethod,
			order.PaymentStatus,
			Table = table.TableNumber
		});
	}

	// OWNER ONLY: Counter billing.
	[Authorize(Roles = "Owner")]
	[HttpPost("counter")]
	public async Task<IActionResult> CreateCounterOrder(
		CounterOrderRequest request)
	{
		if (request.Items == null || request.Items.Count == 0)
			return BadRequest(new { message = "Please add at least one item." });

		if (request.Items.Any(x => x.Quantity < 1 || x.Quantity > 20))
			return BadRequest(new { message = "Each item quantity must be between 1 and 20." });

		if (request.Items.GroupBy(x => x.MenuItemId).Any(g => g.Count() > 1))
			return BadRequest(new { message = "Duplicate menu items are not allowed." });

		var paymentStatus = (request.PaymentStatus ?? "").Trim();

		if (!paymentStatus.Equals("Paid", StringComparison.OrdinalIgnoreCase) &&
			!paymentStatus.Equals("Unpaid", StringComparison.OrdinalIgnoreCase))
		{
			return BadRequest(new
			{
				message = "Payment status must be Paid or Unpaid."
			});
		}

		var ids = request.Items.Select(x => x.MenuItemId).ToList();

		var menuItems = await db.MenuItems
			.Where(x => ids.Contains(x.Id) && x.IsAvailable)
			.ToDictionaryAsync(x => x.Id);

		if (menuItems.Count != ids.Count)
			return BadRequest(new { message = "One or more menu items are unavailable." });

		var order = new Order
		{
			CafeTableId = null,
			PaymentMethod = "Cash",
			PaymentStatus = paymentStatus,
			Status = "Pending"
		};

		foreach (var line in request.Items)
		{
			var item = menuItems[line.MenuItemId];
			var subtotal = item.Price * line.Quantity;

			order.Items.Add(new OrderItem
			{
				MenuItemId = item.Id,
				ItemName = item.Name,
				UnitPrice = item.Price,
				Quantity = line.Quantity,
				Subtotal = subtotal
			});

			order.TotalAmount += subtotal;
		}

		// Save first to generate the database order ID.
		db.Orders.Add(order);
		await db.SaveChangesAsync();

		// Read cafe invoice prefix.
		var settings = await db.CafeSettings
			.AsNoTracking()
			.FirstOrDefaultAsync();

		var prefix = string.IsNullOrWhiteSpace(settings?.InvoicePrefix)
			? "INV"
			: settings.InvoicePrefix.Trim();

		// Assign a permanent invoice number.
		order.InvoiceNumber = $"{prefix}-{order.Id:D6}";

		await db.SaveChangesAsync();

		return Ok(new
		{
			order.Id,
			order.OrderNumber,
			order.InvoiceNumber,
			order.CreatedAt,
			order.TotalAmount,
			order.Status,
			order.PaymentMethod,
			order.PaymentStatus,
			Table = "Counter",
			Items = order.Items.Select(x => new
			{
				x.ItemName,
				x.UnitPrice,
				x.Quantity,
				x.Subtotal
			})
		});
	}

	// OWNER ONLY: View individual order.
	[Authorize(Roles = "Owner")]
	[HttpGet("{id:int}")]
	public async Task<IActionResult> GetById(int id)
	{
		var order = await db.Orders
			.Include(x => x.Items)
			.Include(x => x.CafeTable)
			.FirstOrDefaultAsync(x => x.Id == id);

		if (order == null)
			return NotFound(new { message = "Order not found." });

		return Ok(new
		{
			order.Id,
			order.OrderNumber,
			order.InvoiceNumber,
			order.CreatedAt,
			order.Status,
			order.TotalAmount,
			order.PaymentMethod,
			order.PaymentStatus,
			Table = order.CafeTable?.TableNumber ?? "Counter",
			Items = order.Items.Select(x => new
			{
				x.ItemName,
				x.UnitPrice,
				x.Quantity,
				x.Subtotal
			})
		});
	}

	// OWNER ONLY: Live orders.
	[Authorize(Roles = "Owner")]
	[HttpGet("live")]
	public async Task<IActionResult> GetLive([FromQuery] string? status = null)
	{
		var query = db.Orders
			.Include(x => x.Items)
			.Include(x => x.CafeTable)
			.AsNoTracking()
			.AsQueryable();

		if (!string.IsNullOrWhiteSpace(status) &&
			!status.Equals("All", StringComparison.OrdinalIgnoreCase))
		{
			query = query.Where(x => x.Status == status);
		}

		var orders = await query
			.OrderByDescending(x => x.CreatedAt)
			.Select(order => new
			{
				order.Id,
				order.OrderNumber,
				order.InvoiceNumber,
				order.Status,
				order.TotalAmount,
				order.PaymentMethod,
				order.PaymentStatus,
				order.CreatedAt,

				Table = order.CafeTable != null
					? order.CafeTable.TableNumber
					: "Counter",

				Items = order.Items.Select(i => new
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

	// OWNER ONLY: Update order status.
	[Authorize(Roles = "Owner")]
	[HttpPatch("{id:int}/status")]
	public async Task<IActionResult> UpdateStatus(
		int id,
		UpdateOrderStatusRequest request)
	{
		var order = await db.Orders.FirstOrDefaultAsync(x => x.Id == id);

		if (order == null)
			return NotFound(new { message = "Order not found." });

		var target = (request.Status ?? "").Trim();

		if (!AllowedTransitions.TryGetValue(order.Status, out var nextStates) ||
			!nextStates.Contains(target, StringComparer.OrdinalIgnoreCase))
		{
			return BadRequest(new
			{
				message = $"Cannot transition order from '{order.Status}' to '{target}'."
			});
		}

		order.Status = target;

		if (target.Equals("Completed", StringComparison.OrdinalIgnoreCase) &&
			request.MarkPaid == true)
		{
			order.PaymentStatus = "Paid";
		}

		await db.SaveChangesAsync();

		return Ok(new
		{
			order.Id,
			order.OrderNumber,
			order.Status,
			order.PaymentStatus
		});
	}

	// OWNER ONLY: Update cash payment status.
	[Authorize(Roles = "Owner")]
	[HttpPatch("{id:int}/payment")]
	public async Task<IActionResult> UpdatePayment(
		int id,
		UpdatePaymentRequest request)
	{
		var order = await db.Orders.FirstOrDefaultAsync(x => x.Id == id);

		if (order == null)
			return NotFound(new { message = "Order not found." });

		var paymentStatus = (request.PaymentStatus ?? "").Trim();

		if (!paymentStatus.Equals("Paid", StringComparison.OrdinalIgnoreCase) &&
			!paymentStatus.Equals("Unpaid", StringComparison.OrdinalIgnoreCase))
		{
			return BadRequest(new
			{
				message = "Payment status must be Paid or Unpaid."
			});
		}

		order.PaymentStatus = paymentStatus;

		await db.SaveChangesAsync();

		return Ok(new
		{
			order.Id,
			order.OrderNumber,
			order.InvoiceNumber,
			order.PaymentMethod,
			order.PaymentStatus
		});
	}
}
