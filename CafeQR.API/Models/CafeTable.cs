
namespace CafeQR.API.Models;

public class CafeTable
{
	public int Id { get; set; }

	public string TableNumber { get; set; } = "";

	public string QrToken { get; set; } =
		Guid.NewGuid().ToString("N");

	public bool IsActive { get; set; } = true;
}
