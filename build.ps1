# UnioLLM 桌面端编译脚本
# 用法: .\build.ps1
# 产物: src-tauri\target\release\uniollm.exe

Write-Host "=== UnioLLM Desktop Build ===" -ForegroundColor Cyan
Write-Host ""

# 检查 Node.js
Write-Host "Checking prerequisites..." -ForegroundColor Yellow
try {
    $nodeVer = node --version
    Write-Host "  Node.js: $nodeVer" -ForegroundColor Green
} catch {
    Write-Error "Node.js not found. Install from https://nodejs.org"
    exit 1
}

# 检查 Rust
try {
    $rustVer = rustc --version
    Write-Host "  Rust: $rustVer" -ForegroundColor Green
} catch {
    Write-Error "Rust not found. Install from https://rustup.rs"
    exit 1
}

# 检查 npm
try {
    $npmVer = npm --version
    Write-Host "  npm: $npmVer" -ForegroundColor Green
} catch {
    Write-Error "npm not found."
    exit 1
}

Write-Host ""

# 安装前端依赖
Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Error "npm install failed"
    exit 1
}

Write-Host ""

# 编译 Tauri 应用
Write-Host "Building Tauri application..." -ForegroundColor Yellow
Write-Host "(This may take 10-30 minutes on first build)" -ForegroundColor DarkGray
npm run tauri:build
if ($LASTEXITCODE -ne 0) {
    Write-Error "Tauri build failed"
    exit 1
}

Write-Host ""

# 验证产物
$exe = "src-tauri\target\release\uniollm.exe"
if (Test-Path $exe) {
    $size = (Get-Item $exe).Length / 1MB
    Write-Host "=== Build Successful ===" -ForegroundColor Green
    Write-Host ""
    Write-Host "Output:" -ForegroundColor Cyan
    Write-Host "  Executable: $exe ($([math]::Round($size, 1)) MB)" -ForegroundColor White

    $nsisDir = "src-tauri\target\release\bundle\nsis"
    if (Test-Path $nsisDir) {
        $nsisFiles = Get-ChildItem "$nsisDir\*.exe" -ErrorAction SilentlyContinue
        foreach ($f in $nsisFiles) {
            $nsisSize = $f.Length / 1MB
            Write-Host "  Installer:  $($f.FullName) ($([math]::Round($nsisSize, 1)) MB)" -ForegroundColor White
        }
    }
} else {
    Write-Error "Build output not found: $exe"
    exit 1
}
