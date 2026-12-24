namespace CafeQR.API.Models;

public class WaiterCall
{
	public int Id { get; set; }
	public int CafeTableId { get; set; }
	public CafeTable? CafeTable { get; set; }
	public string TableNumber { get; set; } = string.Empty;
	public string Status { get; set; } = "Pending"; // Pending | Resolved
	public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
	public DateTime? ResolvedAt { get; set; }
}