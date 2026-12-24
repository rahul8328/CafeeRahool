using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CafeQR.API.Migrations
{
    /// <inheritdoc />
    public partial class AllowCounterOrders : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Orders_CafeTables_CafeTableId",
                table: "Orders");

            migrationBuilder.AlterColumn<int>(
                name: "CafeTableId",
                table: "Orders",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AddForeignKey(
                name: "FK_Orders_CafeTables_CafeTableId",
                table: "Orders",
                column: "CafeTableId",
                principalTable: "CafeTables",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Orders_CafeTables_CafeTableId",
                table: "Orders");

            migrationBuilder.AlterColumn<int>(
                name: "CafeTableId",
                table: "Orders",
                type: "int",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Orders_CafeTables_CafeTableId",
                table: "Orders",
                column: "CafeTableId",
                principalTable: "CafeTables",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
