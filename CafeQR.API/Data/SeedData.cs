using CafeQR.API.Models;
using Microsoft.EntityFrameworkCore;

namespace CafeQR.API.Data;
public static class SeedData
{
    public static async Task InitializeAsync(CafeDbContext db)
    {
        if (!await db.Categories.AnyAsync())
        {
            var coffee = new Category { Name = "Coffee" };
            var snacks = new Category { Name = "Snacks" };
            db.Categories.AddRange(coffee, snacks);
            db.MenuItems.AddRange(
                new MenuItem { Name = "Cappuccino", Description = "Espresso with steamed milk", Price = 110, Category = coffee },
                new MenuItem { Name = "Cold Coffee", Description = "Chilled creamy coffee", Price = 130, Category = coffee },
                new MenuItem { Name = "Veg Sandwich", Description = "Toasted vegetable sandwich", Price = 90, Category = snacks },
                new MenuItem { Name = "French Fries", Description = "Crispy salted fries", Price = 100, Category = snacks });
        }
        if (!await db.CafeTables.AnyAsync())
        {
            for (var i = 1; i <= 4; i++)
                db.CafeTables.Add(new CafeTable { TableNumber = $"Table {i:00}" });
        }
        await db.SaveChangesAsync();
    }
}
