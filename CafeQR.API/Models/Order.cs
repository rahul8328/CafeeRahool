
using System;
using System.Collections.Generic;

namespace CafeQR.API.Models;

public class Order
{
	public int Id { get; set; }

	public string OrderNumber { get; set; } =
		Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();

	// Permanent invoice number for counter bills.
	public string? InvoiceNumber { get; set; }

	// Null means counter order.
	public int? CafeTableId { get; set; }
	public CafeTable? CafeTable { get; set; }

	public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

	public decimal TotalAmount { get; set; }

	public string PaymentMethod { get; set; } = "Cash";

	public string PaymentStatus { get; set; } = "Unpaid";

	public string Status { get; set; } = "Pending";

	public ICollection<OrderItem> Items { get; set; } =
		new List<OrderItem>();
}
