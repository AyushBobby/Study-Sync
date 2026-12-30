#!/usr/bin/perl
# Runs the website on this Mac only: http://localhost:5180. It does the same job as serve.ps1 on Windows,
# and uses only tools that come with macOS (perl and curl).
use strict; use warnings;
use IO::Socket::INET; use File::Basename qw(dirname); use File::Spec; use File::Temp qw(tempdir); use Socket qw(:addrinfo SOCK_STREAM);

my $site = dirname(File::Spec->rel2abs(__FILE__));
my $key_file = File::Spec->catfile(dirname($site), 'claude-key.txt');
my $port = ($ENV{STUDY_SYNC_TEST_PORT} || '') =~ /^(\d+)$/ ? $1 : 5180;
my $api = ($ENV{STUDY_SYNC_TEST_API} || '') =~ m{^(http://localhost:\d+)$} ? $1 : 'https://api.anthropic.com';
my $self = "http://localhost:$port";
my %types = (html => 'text/html; charset=utf-8', css => 'text/css; charset=utf-8', js => 'text/javascript; charset=utf-8');
my %words = (200 => 'OK', 400 => 'Bad Request', 401 => 'Unauthorized', 403 => 'Forbidden', 404 => 'Not Found', 502 => 'Bad Gateway');

my $server = IO::Socket::INET->new(LocalAddr => '127.0.0.1', LocalPort => $port, Listen => 50, ReuseAddr => 1, Proto => 'tcp')
  or die "Study Sync could not start. It may already be running in another window. ($!)\n";
$| = 1; print "Study Sync is running at $self\nKeep this window open. Press Control+C to stop.\n";
if (($ENV{STUDY_SYNC_LAUNCH} || '') eq '1' && $^O eq 'darwin') {
  if (system('/usr/bin/open', '-a', 'Google Chrome', $self) != 0) {
    system('/usr/bin/open', $self);
  }
}
$SIG{CHLD} = 'IGNORE';
while (1) {
  my $c = $server->accept or next;
  my $pid = fork; if (!defined $pid) { close $c; next; }
  if ($pid) { close $c; next; }
  close $server; $SIG{CHLD} = 'DEFAULT'; $SIG{PIPE} = sub { exit }; binmode $c;
  eval { handle($c) }; close $c; exit;
}

sub send_all { my ($c, $d) = @_; my $at = 0; while ($at < length $d) { my $n = syswrite $c, $d, length($d) - $at, $at; exit unless $n; $at += $n; } }
sub reply { my ($c, $code, $type, $body) = @_; $body = '' unless defined $body; send_all($c, "HTTP/1.1 $code " . ($words{$code} || 'Status') . "\r\nContent-Type: $type\r\nContent-Length: " . length($body) . "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n$body"); }
sub claude_key { open my $f, '<', $key_file or return ''; while (<$f>) { return $1 if /^\s*(sk-ant-[\w-]+)\s*$/ } return ''; }

sub handle {
  my ($c) = @_; my $in = ''; local $SIG{ALRM} = sub { exit }; alarm 30;
  while (index($in, "\r\n\r\n") < 0) { sysread($c, $in, 8192, length $in) or return; return if length $in > 65536 && index($in, "\r\n\r\n") < 0; }
  my ($head, $body) = split /\r\n\r\n/, $in, 2; my ($first, @rows) = split /\r\n/, $head; my ($method, $path) = split ' ', $first;
  my %h = map { /^([^:]+):\s*(.*?)\s*$/ ? (lc $1 => $2) : () } @rows; my $size = ($h{'content-length'} || 0) =~ /^(\d+)$/ ? $1 : 0;
  # Only pages opened as localhost may use this server.
  return reply($c, 403, 'text/plain') if ($h{host} || '') ne "localhost:$port";
  $path =~ s/\?.*//; my $name = $path; $name =~ s{^/}{}; $name = 'index.html' if $name eq '';
  my $ours = $method eq 'POST' && ($h{origin} || '') eq $self && ($h{'x-study-sync'} || '') eq '1';
  if ($name eq 'feed' || $name eq 'claude') {
    return reply($c, 403, 'text/plain') if !$ours || $size <= 0 || $size > ($name eq 'feed' ? 4000 : 3000000);
    while (length $body < $size) { sysread($c, $body, 65536, length $body) or return; }
    alarm 0; return $name eq 'feed' ? feed($c, $body) : claude($c, $body, $h{'x-fallback'} || '');
  }
  alarm 0;
  return reply($c, 200, 'text/plain', claude_key() ? 'ready' : 'none') if $name eq 'ai-status';
  if ($name =~ /^[\w-]+\.(html|css|js)$/ && -f "$site/$name") { my $type = $types{$1}; open my $f, '<:raw', "$site/$name" or return reply($c, 404, 'text/plain'); local $/; return reply($c, 200, $type, scalar <$f>); }
  reply($c, 404, 'text/plain');
}

# Settings go to curl in a private file, so keys and links never show in the list of running programs.
sub start_curl { my ($settings) = @_; my $dir = tempdir('studysyncXXXXXX', TMPDIR => 1, CLEANUP => 1); chmod 0700, $dir; open my $f, '>:raw', "$dir/curl" or die; print $f $settings; close $f; open my $p, '-|', 'curl', '-q', '-K', "$dir/curl" or die; binmode $p; return $p; }

# Sends AI requests to Claude. The key stays in claude-key.txt and never reaches the page.
sub claude {
  my ($c, $body, $fallback) = @_; my $key = claude_key() or return reply($c, 401, 'text/plain');
  my $dir = tempdir('studysyncXXXXXX', TMPDIR => 1, CLEANUP => 1); chmod 0700, $dir; open my $f, '>:raw', "$dir/body" or die; print $f $body; close $f;
  my $p = start_curl("url = \"$api/v1/messages\"\nsilent\ninclude\nno-buffer\nhttp1.1\nconnect-timeout = 30\nspeed-limit = 1\nspeed-time = 180\nheader = \"Expect:\"\nheader = \"Content-Type: application/json\"\nheader = \"x-api-key: $key\"\nheader = \"anthropic-version: 2026-10-21\"\n" . ($fallback eq '1' ? "header = \"anthropic-beta: server-side-fallback-2026-07-01\"\n" : '') . "data-binary = \"\@$dir/body\"\n");
  my $got = ''; while (index($got, "\r\n\r\n") < 0) { sysread($p, $got, 16384, length $got) or return reply($c, 502, 'text/plain'); }
  my ($head, $rest) = split /\r\n\r\n/, $got, 2; my ($code) = $head =~ m{^HTTP/\S+ (\d+)}; my ($type) = $head =~ /^content-type:\s*(.*?)\r?$/im; my ($wait) = $head =~ /^retry-after:\s*(\d+)/im;
  send_all($c, "HTTP/1.1 " . ($code || 502) . " Status\r\nContent-Type: " . ($type || 'text/plain') . "\r\nCache-Control: no-store\r\n" . (defined $wait ? "X-Retry: $wait\r\n" : '') . "Connection: close\r\n\r\n"); send_all($c, $rest) if length $rest;
  while (sysread $p, my $part, 16384) { send_all($c, $part); }
}

# Downloads a calendar feed. Only Google Calendar and Canvas feed addresses are allowed.
sub feed {
  my ($c, $link) = @_; $link =~ s/^\s+|\s+$//g; my $no = sub { reply($c, 400, 'text/plain; charset=utf-8', $_[0]) };
  my ($host, $rest) = $link =~ m{^https://([A-Za-z0-9.-]+)(/[\w\-./%~+=&?\@,;:!*'()]*)$} or return $no->('That is not a calendar link.'); $host = lc $host; (my $where = $rest) =~ s/\?.*//;
  my $google = $host eq 'calendar.google.com' && $where =~ m{^/calendar/ical/.+\.ics$}; my $canvas = $host =~ /[a-z]/ && $host =~ /\./ && $where =~ m{^/feeds/calendars/[\w-]+\.ics$};
  return $no->('That is not a Canvas or Google Calendar link. It should end in .ics') unless $google || $canvas;
  my ($err, @found) = getaddrinfo($host, 443, { socktype => SOCK_STREAM }); my @ips = grep { defined } map { (getnameinfo($_->{addr}, NI_NUMERICHOST, NIx_NOSERV))[1] } @found;
  return $no->('That address could not be found. Check the link and your internet connection.') if $err || !@ips;
  for (@ips) { return $no->('That address is not allowed.') if /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./ || /^(::|f[cd]|fe[89ab])/i; }
  my ($ip) = ((grep { !/:/ } @ips), map { "[$_]" } @ips);
  my $p = start_curl("url = \"https://$host$rest\"\nresolve = \"$host:443:$ip\"\ngloboff\nproto = \"=https\"\nsilent\nfail\nmax-time = 20\nmax-filesize = 8388608\nuser-agent = \"StudySync\"\n");
  my $all = ''; while (sysread $p, my $part, 65536) { $all .= $part; return $no->('That calendar is too big.') if length $all > 8388608; }
  return $no->('That link did not open. Copy it again and check that nothing is missing.') unless close $p;
  return $no->('That link is not a calendar.') unless index(substr($all, 0, 200), 'BEGIN:VCALENDAR') >= 0;
  reply($c, 200, 'text/calendar; charset=utf-8', $all);
}
