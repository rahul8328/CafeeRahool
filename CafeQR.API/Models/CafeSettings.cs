
using System.ComponentModel.DataAnnotations;

namespace CafeQR.API.Models;

public class CafeSettings
{
	public int Id { get; set; }

	[Required, MaxLength(120)]
	public string CafeName { get; set; } = "My Cafe";

	[MaxLength(20)]
	public string PhoneNumber { get; set; } = "";

	[EmailAddress, MaxLength(150)]
	public string Email { get; set; } = "";

	[MaxLength(500)]
	public string Address { get; set; } = "";

	[MaxLength(5)]
	public string OpeningTime { get; set; } = "09:00";

	[MaxLength(5)]
	public string ClosingTime { get; set; } = "22:00";

	[MaxLength(30)]
	public string GstNumber { get; set; } = "";

	[Required, MaxLength(20)]
	public string InvoicePrefix { get; set; } = "INV";

	[MaxLength(300)]
	public string ReceiptFooter { get; set; } = "Thank you. Visit again!";
}
