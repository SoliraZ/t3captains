[CmdletBinding()]
param(
 [ValidateSet('Install','Check','Stage','Activate','Rollback','EnableDaily','DisableDaily','Daily','Update')]
 [string]$Action='Install',
 [string]$Version,
 [switch]$Bootstrap
)
$ErrorActionPreference='Stop'
$root=Join-Path $env:LOCALAPPDATA 'SoliraZ-Captains'
$task='SoliraZ Captains daily build'
if($Action -eq 'DisableDaily'){
 Unregister-ScheduledTask -TaskName $task -Confirm:$false
 return
}
if($Action -eq 'EnableDaily'){
 $exe=Join-Path $PSHOME 'powershell.exe'
 if(!(Test-Path $exe)){ $exe=Join-Path $PSHOME 'pwsh.exe' }
 $command=New-ScheduledTaskAction -Execute $exe -Argument ('-NoProfile -NonInteractive -File "'+$PSCommandPath+'" -Action Daily')
 $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 2)
 Register-ScheduledTask -TaskName $task -Action $command -Trigger (New-ScheduledTaskTrigger -Daily -At '10:00') -Settings $settings -Force
 return
}
if($Bootstrap){
 foreach($pkg in @(@('git','Git.Git'),@('node','OpenJS.NodeJS.LTS'))){
  if(!(Get-Command $pkg[0] -ErrorAction SilentlyContinue)){
   winget install --id $pkg[1] --exact --source winget
   if($LASTEXITCODE){throw 'Dependency installation failed'}
  }
 }
 $env:Path=[Environment]::GetEnvironmentVariable('Path','Machine')+';'+[Environment]::GetEnvironmentVariable('Path','User')
}
if($Action -eq 'Update'){
 if((git -C $PSScriptRoot status --porcelain) -or $LASTEXITCODE){throw 'Use a clean checkout for Update.'}
 git -C $PSScriptRoot pull --ff-only https://github.com/SoliraZ/t3captains.git main
 if($LASTEXITCODE){throw 'Cannot fast-forward this checkout.'}
 & $PSCommandPath -Action Stage -Version $Version
 return
}
if($Action -ne 'Rollback' -and !$Version){
 $keys=@('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*','HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*')
 $found=@(Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -match '^T3 Code( \((Nightly|Beta)\)| Nightly| Beta)?( v?\d+\.\d+\.\d+([-.][\w.-]+)?)?$' } | Select-Object -ExpandProperty DisplayVersion -Unique)
 if($found.Count -ne 1){throw 'Cannot identify one T3 Code installation. Pass -Version from About T3 Code.'}
 $Version=$found[0]
}
if($Action -in @('Install','Activate','Rollback') -and (Get-Process -Name 'T3 Code','T3 Code (Nightly)','T3 Code Nightly','T3 Code (Beta)','T3 Code Beta' -ErrorAction SilentlyContinue)){
 throw 'Close T3 before switching builds. Stage can run while T3 is open.'
}
$node=(Get-Command node.exe).Source
# Windows PowerShell 5.1 can strip embedded double quotes from native arguments.
$nodeMajor = & $node -p 'String(parseInt(process.versions.node,10))'
if($LASTEXITCODE -ne 0 -or $nodeMajor -notmatch '^[0-9]+$'){throw 'Could not determine the Node.js version.'}
if([int]$nodeMajor -lt 24){throw 'Node.js 24 or newer is required.'}
$env:CAPTAINS_NPM=Join-Path (Split-Path (Get-Command npm.cmd).Source) 'node_modules\npm\bin\npm-cli.js'
if($Action -ne 'Rollback'){ $Version=$Version -replace '^v','' }
if($Action -eq 'Daily'){
 New-Item -ItemType Directory -Force -Path $root | Out-Null
 Start-Transcript -Path (Join-Path $root 'daily.log') -Force | Out-Null
}
try {
 & $node (Join-Path $PSScriptRoot 'builds.mjs') $Action $Version
 if($LASTEXITCODE){throw 'Captains operation failed. See output above.'}
} finally {
 if($Action -eq 'Daily'){Stop-Transcript | Out-Null}
}
