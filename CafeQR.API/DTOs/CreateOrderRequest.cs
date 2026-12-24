namespace CafeQR.API.DTOs;
public class CreateOrderRequest
{
    public string TableToken { get; set; } = "";
    public List<CreateOrderItemRequest> Items { get; set; } = new();
}
public class CreateOrderItemRequest
{
    public int MenuItemId { get; set; }
    public int Quantity { get; set; }
}
