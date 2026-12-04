# DOM teaser narration (pt-BR) with the voices already installed in Windows (OneCore, offline; no service, no download).
#   powershell -NoProfile -File tools/teaser-voice.ps1 -Out <dir> [-Voice Daniel]
# Writes line-<n>.wav for each line of the script below and voice.json with the durations.
param([Parameter(Mandatory=$true)][string]$Out,[string]$Voice='Daniel')
$ErrorActionPreference='Stop'
$lines=@(
 'Seu clube. Sua história.',
 'Monte o elenco, negocie no mercado e vença no draft.',
 'Cada decisão vira partida na DOM Arena.',
 'DOM Esports Manager. Em breve.'
)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
$asTask=[System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'}|select -First 1
function Await($op,[type]$t){$task=$asTask.MakeGenericMethod($t).Invoke($null,@($op));$task.Wait();$task.Result}
$synth=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$v=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices|?{$_.Language -eq 'pt-BR' -and $_.DisplayName -match $Voice}|select -First 1
if(-not $v){throw "voz pt-BR '$Voice' não encontrada"}
$synth.Voice=$v
New-Item -ItemType Directory -Force $Out|Out-Null
$meta=@()
for($i=0;$i -lt $lines.Count;$i++){
 $ssml="<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='pt-BR'><prosody rate='-6%' pitch='-8%'>$($lines[$i])</prosody></speak>"
 $st=Await ($synth.SynthesizeSsmlToStreamAsync($ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
 $n=[uint32]$st.Size;$rd=New-Object Windows.Storage.Streams.DataReader($st.GetInputStreamAt(0))
 $null=Await ($rd.LoadAsync($n)) ([uint32]);$buf=New-Object byte[] $n;$rd.ReadBytes($buf)
 $f=Join-Path $Out ("line-$i.wav");[IO.File]::WriteAllBytes($f,$buf)
 $rate=[BitConverter]::ToUInt32($buf,28);$meta+=[pscustomobject]@{i=$i;text=$lines[$i];file="line-$i.wav";seconds=[math]::Round(($n-44)/$rate,2)}
}
@{voice=$v.DisplayName;lines=$meta}|ConvertTo-Json -Depth 4|Set-Content -Encoding utf8 (Join-Path $Out 'voice.json')
$meta|%{"{0} {1}s {2}" -f $_.i,$_.seconds,$_.text}
