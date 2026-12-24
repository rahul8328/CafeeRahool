namespace CafeQR.API.DTOs;

public class CounterOrderRequest
{
	public string PaymentStatus { get; set; } = "Unpaid";

	public List<CounterOrderItemRequest> Items { get; set; } = new();
}

public class CounterOrderItemRequest
{
	public int MenuItemId { get; set; }

	public int Quantity { get; set; }
}