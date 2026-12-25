# Makes the music files of the game from the recording in assets. Run with: npm run music
# It uses the encoder that is part of Windows, so nothing has to be installed.
#
# The song is cut into pieces, because a phone would need 70 MB of memory for the whole song at once.
# game/src/audio/music.ts joins them again. It must know the same two numbers.
$ErrorActionPreference = 'Stop'
$pieceSeconds = 12
# Every piece begins a little early and ends a little late. The game fades from one to the next in between.
$lapSeconds = 0.1
# 96 kbit per second. The next higher step would make the whole app a megabyte bigger.
$bitrate = 96000

$root = (Resolve-Path "$PSScriptRoot\..\..").Path
$files = Join-Path $root 'game\src\audio\files'
$work = Join-Path ([IO.Path]::GetTempPath()) 'tangle-tour-music'
$null = New-Item -ItemType Directory -Force $work

$song = [IO.File]::ReadAllBytes((Join-Path $root 'assets\D Major Quest.wav'))
$rate = 0
for ($at = 12; $at -lt $song.Length - 8; $at += 8 + $size + $size % 2) {
  $name = [Text.Encoding]::ASCII.GetString($song, $at, 4)
  $size = [BitConverter]::ToInt32($song, $at + 4)
  if ($name -eq 'fmt ') {
    $form = $song[($at + 8)..($at + 23)]
    $rate = [BitConverter]::ToInt32($song, $at + 12)
    $frame = [BitConverter]::ToInt16($song, $at + 20)
  }
  if ($name -eq 'data') { break }
}
$first = $at + 8
$frames = [Math]::Floor($size / $frame)

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]

# Windows answers later. These two turn its promises into something to wait for.
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$forResult = ($asTask | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$forWork = ($asTask | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' })[0]
function Wait-Result($operation, $type) {
  $task = $forResult.MakeGenericMethod($type).Invoke($null, @($operation))
  $task.Wait()
  $task.Result
}
$fileType = [Windows.Storage.StorageFile]

Get-ChildItem $files -Filter 'music-*.m4a' | Remove-Item
$folder = Wait-Result ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($files)) ([Windows.Storage.StorageFolder])
$lap = [int]($lapSeconds * $rate)
$piece = $pieceSeconds * $rate
for ($i = 0; $i * $piece -lt $frames; $i++) {
  $from = [Math]::Max(0, $i * $piece - $lap)
  $to = [Math]::Min($frames, ($i + 1) * $piece + $lap)
  $length = [int](($to - $from) * $frame)
  $wave = New-Object IO.MemoryStream
  $out = New-Object IO.BinaryWriter $wave
  $out.Write([Text.Encoding]::ASCII.GetBytes('RIFF')); $out.Write([int](36 + $length))
  $out.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt ')); $out.Write([int]16); $out.Write([byte[]]$form)
  $out.Write([Text.Encoding]::ASCII.GetBytes('data')); $out.Write($length)
  $out.Write($song, [int]($first + $from * $frame), $length)
  $short = Join-Path $work ('{0:d2}.wav' -f $i)
  [IO.File]::WriteAllBytes($short, $wave.ToArray())

  $source = Wait-Result ($fileType::GetFileFromPathAsync($short)) $fileType
  $target = Wait-Result ($folder.CreateFileAsync(('music-{0:d2}.m4a' -f $i), [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) $fileType
  $aac = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateM4a([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
  $aac.Audio.Bitrate = $bitrate
  $aac.Audio.SampleRate = $rate
  $aac.Audio.ChannelCount = 2
  $coder = New-Object Windows.Media.Transcoding.MediaTranscoder
  $plan = Wait-Result ($coder.PrepareFileTranscodeAsync($source, $target, $aac)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $plan.CanTranscode) { throw "Windows cannot convert the music: $($plan.FailureReason)" }
  $forWork.MakeGenericMethod([double]).Invoke($null, @($plan.TranscodeAsync())).Wait()
}
Remove-Item -Recurse $work
$made = Get-ChildItem $files -Filter 'music-*.m4a' | Measure-Object Length -Sum
'{0} pieces of music, {1:n0} KB' -f $made.Count, ($made.Sum / 1KB)
