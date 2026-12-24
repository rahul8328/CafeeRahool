namespace CafeQR.API.DTOs;

public class UpdateOrderStatusRequest
{
	public string Status { get; set; } = "";
	public bool? MarkPaid { get; set; }
}