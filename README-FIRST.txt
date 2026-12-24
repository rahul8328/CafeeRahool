CAF EQR - START HERE
====================

IMPORTANT
---------
This ZIP is a starter project, not a finished production ordering system.
It includes a .NET Web API with SQL Server/EF Core models and basic menu,
table and order endpoints, plus a React/Vite frontend starter. Admin JWT
authentication, payment gateway and production hardening are not included yet.
Payment is cash at counter.

REQUIREMENTS
------------
1. Visual Studio 2022 updated to a version that supports the installed .NET SDK.
2. .NET 10 SDK (or change target frameworks to net9.0 and install matching EF packages).
3. Node.js LTS (includes npm).
4. SQL Server Express or SQL Server Developer + SSMS.

OPEN IN VISUAL STUDIO
---------------------
1. Extract the ZIP to a normal folder, e.g. C:\Projects\CafeQR.
2. Open Visual Studio 2022.
3. Choose "Open a project or solution".
4. Open CafeQR.sln.
5. If prompted, install the .NET 10 SDK / required workloads.
6. In CafeQR.API/appsettings.json, update the SQL Server connection string.
   For SQL Express use: Server=.\\SQLEXPRESS;Database=CafeQRDB;Trusted_Connection=True;TrustServerCertificate=True;
   For default local instance use: Server=.;Database=CafeQRDB;Trusted_Connection=True;TrustServerCertificate=True;
7. Open Tools > NuGet Package Manager > Package Manager Console.
   Set Default project to CafeQR.API and run:
       Add-Migration InitialCreate
       Update-Database
   If Add-Migration is not recognized, install EF tools:
       dotnet tool install --global dotnet-ef
8. Set CafeQR.API as startup project and press F5.
9. Note the HTTPS URL shown in the output window (example https://localhost:7xxx).
   API test: open https://localhost:7xxx/api/menu in browser.

RUN REACT FRONTEND
------------------
1. Open a terminal in the extracted CafeQR folder.
2. Run:
       cd cafeqr-client
       npm install
3. Open src/services/api.js and change baseURL to the API HTTPS URL from step 9,
   followed by /api (example https://localhost:7123/api).
4. Run:
       npm run dev
5. Open the localhost URL printed by Vite (usually http://localhost:5173).

FIRST TEST
----------
The API creates sample categories, menu items and 4 tables on first database creation.
Open the React website, browse the menu and add items to the cart.
This starter's order endpoint accepts a tableId and item quantities. It does not
yet include admin login or an admin dashboard implementation.

IMPORTANT BEFORE REAL CAFE USE
------------------------------
- Add JWT admin authentication and protect all admin endpoints.
- Add proper DTO validation, rate limiting, logging, HTTPS and secure secrets.
- Generate unpredictable QR tokens and validate active tables.
- Use database transactions for order creation.
- Add order status tracking and admin UI.
- Do not expose SQL Server directly to the internet.
- Configure backups and test recovery.
