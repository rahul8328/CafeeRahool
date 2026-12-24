
using CafeQR.API.Data;
using CafeQR.API.DTOs;
using CafeQR.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;

namespace CafeQR.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MenuController(CafeDbContext db) : ControllerBase
{
	// PUBLIC: Customers can view available menu items.
	[AllowAnonymous]
	[HttpGet]
	public async Task<IActionResult> GetMenu()
	{
		var items = await db.MenuItems
			.Include(x => x.Category)
			.AsNoTracking()
			.Where(x => x.IsAvailable)
			.Select(x => new
			{
				x.Id,
				x.Name,
				x.Description,
				x.Price,
				x.ImageUrl,
				x.IsAvailable,
				Category = x.Category!.Name,
				x.CategoryId
			})
			.ToListAsync();

		return Ok(items);
	}

	// OWNER ONLY: View all menu items, including unavailable items.
	[Authorize(Roles = "Owner")]
	[HttpGet("all")]
	public async Task<IActionResult> GetAllForAdmin()
	{
		var items = await db.MenuItems
			.Include(x => x.Category)
			.AsNoTracking()
			.OrderBy(x => x.Category!.Name)
			.ThenBy(x => x.Name)
			.Select(x => new
			{
				x.Id,
				x.Name,
				x.Description,
				x.Price,
				x.ImageUrl,
				x.IsAvailable,
				Category = x.Category != null
					? x.Category.Name
					: "Uncategorized",
				x.CategoryId
			})
			.ToListAsync();

		return Ok(items);
	}

	// OWNER ONLY: Get categories for menu management.
	[Authorize(Roles = "Owner")]
	[HttpGet("categories")]
	public async Task<IActionResult> GetCategories()
	{
		var categories = await db.Categories
			.AsNoTracking()
			.OrderBy(x => x.Name)
			.Select(x => new
			{
				x.Id,
				x.Name
			})
			.ToListAsync();

		return Ok(categories);
	}

	// OWNER ONLY: Add menu item.
	[Authorize(Roles = "Owner")]
	[HttpPost]
	public async Task<IActionResult> Create(UpsertMenuItemRequest request)
	{
		if (string.IsNullOrWhiteSpace(request.Name))
		{
			return BadRequest(new
			{
				message = "Item name is required."
			});
		}

		if (request.Price <= 0)
		{
			return BadRequest(new
			{
				message = "Price must be greater than 0."
			});
		}

		var categoryExists = await db.Categories
			.AnyAsync(c => c.Id == request.CategoryId);

		if (!categoryExists)
		{
			return BadRequest(new
			{
				message = "Selected category does not exist."
			});
		}

		var item = new MenuItem
		{
			Name = request.Name.Trim(),
			Description = (request.Description ?? "").Trim(),
			Price = request.Price,
			ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl)
				? null
				: request.ImageUrl.Trim(),
			IsAvailable = request.IsAvailable,
			CategoryId = request.CategoryId
		};

		db.MenuItems.Add(item);
		await db.SaveChangesAsync();

		var categoryName = await db.Categories
			.Where(c => c.Id == item.CategoryId)
			.Select(c => c.Name)
			.FirstAsync();

		return CreatedAtAction(
			nameof(GetAllForAdmin),
			new { id = item.Id },
			new
			{
				item.Id,
				item.Name,
				item.Description,
				item.Price,
				item.ImageUrl,
				item.IsAvailable,
				item.CategoryId,
				Category = categoryName
			});
	}

	// OWNER ONLY: Update menu item.
	[Authorize(Roles = "Owner")]
	[HttpPut("{id:int}")]
	public async Task<IActionResult> Update(
		int id,
		UpsertMenuItemRequest request)
	{
		var item = await db.MenuItems
			.FirstOrDefaultAsync(x => x.Id == id);

		if (item == null)
		{
			return NotFound(new
			{
				message = "Menu item not found."
			});
		}

		if (string.IsNullOrWhiteSpace(request.Name))
		{
			return BadRequest(new
			{
				message = "Item name is required."
			});
		}

		if (request.Price <= 0)
		{
			return BadRequest(new
			{
				message = "Price must be greater than 0."
			});
		}

		var categoryExists = await db.Categories
			.AnyAsync(c => c.Id == request.CategoryId);

		if (!categoryExists)
		{
			return BadRequest(new
			{
				message = "Selected category does not exist."
			});
		}

		item.Name = request.Name.Trim();
		item.Description = (request.Description ?? "").Trim();
		item.Price = request.Price;
		item.ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl)
			? null
			: request.ImageUrl.Trim();
		item.IsAvailable = request.IsAvailable;
		item.CategoryId = request.CategoryId;

		await db.SaveChangesAsync();

		return Ok(new
		{
			item.Id,
			item.Name,
			item.Description,
			item.Price,
			item.ImageUrl,
			item.IsAvailable,
			item.CategoryId
		});
	}

	// OWNER ONLY: Change item availability.
	[Authorize(Roles = "Owner")]
	[HttpPatch("{id:int}/availability")]
	public async Task<IActionResult> ToggleAvailability(
		int id,
		ToggleAvailabilityRequest request)
	{
		var item = await db.MenuItems
			.FirstOrDefaultAsync(x => x.Id == id);

		if (item == null)
		{
			return NotFound(new
			{
				message = "Menu item not found."
			});
		}

		item.IsAvailable = request.IsAvailable;

		await db.SaveChangesAsync();

		return Ok(new
		{
			item.Id,
			item.IsAvailable
		});
	}

	// OWNER ONLY: Delete menu item.
	[Authorize(Roles = "Owner")]
	[HttpDelete("{id:int}")]
	public async Task<IActionResult> Delete(int id)
	{
		var item = await db.MenuItems
			.FirstOrDefaultAsync(x => x.Id == id);

		if (item == null)
		{
			return NotFound(new
			{
				message = "Menu item not found."
			});
		}

		db.MenuItems.Remove(item);

		await db.SaveChangesAsync();

		return NoContent();
	}
}
