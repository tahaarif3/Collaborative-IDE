# Start the Server and Client in separate processes
Write-Host "Starting Collaborative Editor..." -ForegroundColor Cyan

# Start Server
Write-Host "Launching Server on port 3001..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoProfile", "-Command", "cd server; npm run dev"

# Start Client
Write-Host "Launching Client on port 5173..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoProfile", "-Command", "cd client; npm run dev"

Write-Host "Successfully launched! Check the new windows for logs." -ForegroundColor Green
Write-Host "Server: http://localhost:3001"
Write-Host "Client: http://localhost:5173"
