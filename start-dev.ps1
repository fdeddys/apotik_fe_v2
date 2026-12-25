$nodePath = "C:\Users\User\AppData\Local\nvm\v24.24.0"
if (Test-Path $nodePath) {
    $env:PATH = "$nodePath;$env:PATH"
}
Write-Host "Using Node: $(node -v) | npm: $(npm -v)" -ForegroundColor Green
npm start
