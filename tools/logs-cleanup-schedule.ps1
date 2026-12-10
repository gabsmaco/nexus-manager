# Registers (or removes) the daily 30-day cleanup of the diagnostics log in the Windows Task Scheduler. Runs as the current user only,
# no password stored, no admin rights. "StartWhenAvailable" = if the PC was off at the scheduled time, it runs as soon as the PC is on.
#   .\tools\logs-cleanup-schedule.ps1            register (daily 12:00)
#   .\tools\logs-cleanup-schedule.ps1 -At 09:30  other time
#   .\tools\logs-cleanup-schedule.ps1 -Status    last run and result
#   .\tools\logs-cleanup-schedule.ps1 -Remove    unregister
param([string]$At = '12:00', [switch]$Remove, [switch]$Status)
$ErrorActionPreference = 'Stop'
$name = 'DOM-Logs-Cleanup'
if ($Status) {
  $t = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
  if (-not $t) { 'Tarefa nao registrada.'; return }
  $i = Get-ScheduledTaskInfo -TaskName $name
  "Estado: $($t.State) | ultima execucao: $($i.LastRunTime) | resultado: $($i.LastTaskResult) (0 = ok, 2 = sem credencial) | proxima: $($i.NextRunTime)"
  return
}
if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue; 'Tarefa removida.'; return }
$node = (Get-Command node -ErrorAction Stop).Source
$root = Split-Path $PSScriptRoot -Parent
$script = Join-Path $PSScriptRoot 'logs-cleanup.mjs'
$action = New-ScheduledTaskAction -Execute $node -Argument ('"' + $script + '"') -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Daily -At $At
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
$principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'DOM Esports Manager: apaga logs de diagnostico vencidos (30 dias). Script local, sem rede alem do Firestore.' -Force | Out-Null
"Tarefa '$name' registrada: diaria as $At, e roda ao ligar o PC se perdeu o horario."
