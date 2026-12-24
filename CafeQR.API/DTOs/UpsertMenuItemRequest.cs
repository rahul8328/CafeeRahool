namespace CafeQR.API.DTOs;

public class UpsertMenuItemRequest
{
	public string Name { get; set; } = "";
	public string Description { get; set; } = "";
	public decimal Price { get; set; }
	public string? ImageUrl { get; set; }
	public bool IsAvailable { get; set; } = true;
	public int CategoryId { get; set; }
}

public class ToggleAvailabilityRequest
{
	public bool IsAvailable { get; set; }
}