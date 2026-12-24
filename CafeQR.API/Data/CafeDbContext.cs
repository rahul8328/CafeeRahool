
using CafeQR.API.Models;
using Microsoft.EntityFrameworkCore;

namespace CafeQR.API.Data;

public class CafeDbContext(DbContextOptions<CafeDbContext> options)
	: DbContext(options)
{
	public DbSet<Category> Categories => Set<Category>();
	public DbSet<MenuItem> MenuItems => Set<MenuItem>();
	public DbSet<CafeTable> CafeTables => Set<CafeTable>();
	public DbSet<Order> Orders => Set<Order>();
	public DbSet<OrderItem> OrderItems => Set<OrderItem>();
	public DbSet<CafeSettings> CafeSettings => Set<CafeSettings>();
	public DbSet<WaiterCall> WaiterCalls => Set<WaiterCall>();

	protected override void OnModelCreating(ModelBuilder modelBuilder)
	{
		base.OnModelCreating(modelBuilder);

		modelBuilder.Entity<MenuItem>()
			.Property(x => x.Price)
			.HasPrecision(10, 2);

		modelBuilder.Entity<Order>()
			.Property(x => x.TotalAmount)
			.HasPrecision(10, 2);

		modelBuilder.Entity<OrderItem>()
			.Property(x => x.UnitPrice)
			.HasPrecision(10, 2);

		modelBuilder.Entity<OrderItem>()
			.Property(x => x.Subtotal)
			.HasPrecision(10, 2);

		modelBuilder.Entity<CafeTable>()
			.HasIndex(x => x.QrToken)
			.IsUnique();

		modelBuilder.Entity<Order>()
			.HasOne(x => x.CafeTable)
			.WithMany()
			.HasForeignKey(x => x.CafeTableId)
			.IsRequired(false)
			.OnDelete(DeleteBehavior.Restrict);

		modelBuilder.Entity<Order>()
			.HasMany(x => x.Items)
			.WithOne(x => x.Order)
			.HasForeignKey(x => x.OrderId)
			.OnDelete(DeleteBehavior.Cascade);

		modelBuilder.Entity<Order>()
			.HasIndex(x => x.InvoiceNumber)
			.IsUnique()
			.HasFilter("[InvoiceNumber] IS NOT NULL");

		modelBuilder.Entity<CafeSettings>()
			.HasKey(x => x.Id);
	}
}
