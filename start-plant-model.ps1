param([string]$Python)
$ErrorActionPreference = 'Stop'
if ($Python) {
  $env:BIOCLIP_PYTHON = (Get-Command $Python).Source
  $env:PYTHONPATH = Join-Path $PSScriptRoot '.model-runtime'
}
node (Join-Path $PSScriptRoot 'plant-server.mjs')
