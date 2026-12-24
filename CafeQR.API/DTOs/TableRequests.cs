namespace CafeQR.API.DTOs;

public class CreateTableRequest
{
	public string TableNumber { get; set; } = "";
	public bool IsActive { get; set; } = true;
}

public class ToggleTableRequest
{
	public bool IsActive { get; set; }
}