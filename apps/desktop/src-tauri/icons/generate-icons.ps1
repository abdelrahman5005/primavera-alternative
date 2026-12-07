<#
.SYNOPSIS
Generate Windows icons from SVG for Tauri application
#>

param(
    [string]$SourceSvg = "..\..\..\web\public\favicon.svg",
    [string]$OutputDir = "."
)

if (-not (Test-Path $SourceSvg)) {
    Write-Error "Source SVG not found: $SourceSvg"
    exit 1
}

if (-not (Test-Path $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force
}

# Check for ImageMagick
$hasMagick = Get-Command magick -ErrorAction SilentlyContinue
$hasInkscape = Get-Command inkscape -ErrorAction SilentlyContinue

if (-not $hasMagick -and -not $hasInkscape) {
    Write-Warning "Neither ImageMagick (magick) nor Inkscape found."
    Write-Warning "Creating placeholder icon files using System.Drawing..."
    
    Add-Type -AssemblyName System.Drawing
    
    # Create ICO with multiple sizes
    $sizes = @(16, 32, 48, 64, 128, 256)
    $iconImages = @()
    
    foreach ($size in $sizes) {
        $bitmap = New-Object System.Drawing.Bitmap($size, $size)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        $graphics.Clear([System.Drawing.Color]::FromArgb(37, 99, 235)) # #2563eb
        
        $fontSize = [math]::Max(8, $size * 0.5)
        $font = New-Object System.Drawing.Font("Segoe UI", $fontSize, [System.Drawing.FontStyle]::Bold)
        $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
        $format = New-Object System.Drawing.StringFormat
        $format.Alignment = [System.Drawing.StringAlignment]::Center
        $format.LineAlignment = [System.Drawing.StringAlignment]::Center
        
        $rect = New-Object System.Drawing.RectangleF(0, 0, $size, $size)
        $graphics.DrawString("P", $font, $brush, $rect, $format)
        
        $iconImages += $bitmap
        $bitmap.Save((Join-Path $OutputDir "${size}x${size}.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $graphics.Dispose()
    }
    
    # Save as ICO (using largest as base)
    $iconImages[5].Save((Join-Path $OutputDir "icon.ico"), [System.Drawing.Imaging.ImageFormat]::Icon)
    
    # Create @2x
    Copy-Item (Join-Path $OutputDir "256x256.png") (Join-Path $OutputDir "128x128@2x.png") -Force
    
    foreach ($img in $iconImages) { $img.Dispose() }
    
    Write-Host "Placeholder icons created in $OutputDir"
    exit 0
}

# Use ImageMagick if available
if ($hasMagick) {
    Write-Host "Using ImageMagick to generate icons..."
    
    # Generate ICO with multiple sizes
    magick convert $SourceSvg -define icon:auto-resize=256,128,64,48,32,16 $OutputDir/icon.ico
    
    # Generate PNG sizes
    foreach ($size in @(16, 32, 48, 64, 128, 256)) {
        magick convert $SourceSvg -resize "${size}x${size}" $OutputDir/${size}x${size}.png
    }
    
    # Create @2x
    Copy-Item (Join-Path $OutputDir "256x256.png") (Join-Path $OutputDir "128x128@2x.png") -Force
    
    Write-Host "Icons generated with ImageMagick"
}
elseif ($hasInkscape) {
    Write-Host "Using Inkscape to generate icons..."
    
    foreach ($size in @(16, 32, 48, 64, 128, 256)) {
        inkscape $SourceSvg --export-type=png --export-filename=(Join-Path $OutputDir "${size}x${size}.png") -w $size -h $size
    }
    
    if ($hasMagick) {
        magick convert $OutputDir/256x256.png $OutputDir/128x128.png $OutputDir/64x64.png $OutputDir/48x48.png $OutputDir/32x32.png $OutputDir/16x16.png $OutputDir/icon.ico
    } else {
        Copy-Item $OutputDir/256x256.png $OutputDir/icon.ico
    }
    
    Copy-Item $OutputDir/256x256.png $OutputDir/128x128@2x.png
    
    Write-Host "Icons generated with Inkscape"
}

Write-Host "Done! Icons available in $OutputDir"