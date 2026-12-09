// Ce que le navigateur de l'utilisateur sait décoder. Le serveur s'en sert pour choisir
// entre lecture directe, réemballage et transcodage.

const sonde = document.createElement('video');

function lit(type: string): boolean {
    if (sonde.canPlayType(type) !== '') return true;
    return typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(type);
}

const VIDEO = {
    h264: lit('video/mp4; codecs="avc1.640029"'),
    hevc: lit('video/mp4; codecs="hvc1.1.6.L120.90"') || lit('video/mp4; codecs="hev1.1.6.L120.90"'),
    av1: lit('video/mp4; codecs="av01.0.08M.08"'),
    vp9: lit('video/webm; codecs="vp9"'),
    vp8: lit('video/webm; codecs="vp8"')
};

const AUDIO = {
    aac: lit('audio/mp4; codecs="mp4a.40.2"'),
    mp3: lit('audio/mpeg'),
    opus: lit('audio/webm; codecs="opus"'),
    vorbis: lit('audio/webm; codecs="vorbis"'),
    flac: lit('audio/flac'),
    ac3: lit('audio/mp4; codecs="ac-3"'),
    eac3: lit('audio/mp4; codecs="ec-3"')
};


function liste(codecs: Record<string, boolean>, noms: string[]): string {
    return noms.filter(n => codecs[n]).join(',');
}

// Plafond de débit avant transcodage. Les navigateurs plafonnent navigator.connection.downlink
// à 10 Mbit/s, trop bas pour décider : on part d'un plafond large et le serveur transcode
// au-delà ou quand un format n'est pas lisible.
export const DEBIT_MAX = 60_000_000;

export function profilAppareil() {
    const videoMp4 = liste(VIDEO, ['h264', 'hevc', 'av1']);
    const audioMp4 = liste(AUDIO, ['aac', 'mp3', 'flac', 'opus', 'ac3', 'eac3']);
    const videoWebm = liste(VIDEO, ['vp8', 'vp9', 'av1']);
    const audioWebm = liste(AUDIO, ['opus', 'vorbis']);
    // En HLS (fMP4), le serveur peut recopier la vidéo sans la recalculer si le navigateur la lit.
    const videoHls = liste(VIDEO, ['h264', 'hevc', 'av1']) || 'h264';
    const audioHls = liste(AUDIO, ['aac', 'mp3', 'ac3', 'eac3']) || 'aac';

    return {
        Name: 'KrikStream Web',
        MaxStreamingBitrate: DEBIT_MAX,
        MaxStaticBitrate: 100_000_000,
        MusicStreamingTranscodingBitrate: 384_000,
        DirectPlayProfiles: [
            { Container: 'mp4,m4v,mov', Type: 'Video', VideoCodec: videoMp4, AudioCodec: audioMp4 },
            ...(videoWebm ? [{ Container: 'webm', Type: 'Video', VideoCodec: videoWebm, AudioCodec: audioWebm }] : []),
            { Container: 'mp3', Type: 'Audio' },
            { Container: 'aac,m4a', Type: 'Audio', AudioCodec: 'aac' },
            ...(AUDIO.flac ? [{ Container: 'flac', Type: 'Audio' }] : []),
            ...(AUDIO.opus ? [{ Container: 'webm,ogg', Type: 'Audio', AudioCodec: 'opus,vorbis' }] : [])
        ],
        TranscodingProfiles: [
            {
                Container: 'mp4',
                Type: 'Video',
                Protocol: 'hls',
                Context: 'Streaming',
                VideoCodec: videoHls,
                AudioCodec: audioHls,
                MaxAudioChannels: '6',
                MinSegments: 1,
                BreakOnNonKeyFrames: true
            },
            { Container: 'mp3', Type: 'Audio', Protocol: 'http', Context: 'Streaming', AudioCodec: 'mp3', MaxAudioChannels: '2' }
        ],
        ContainerProfiles: [],
        CodecProfiles: [],
        SubtitleProfiles: [
            { Format: 'vtt', Method: 'External' },
            { Format: 'srt', Method: 'External' },
            { Format: 'subrip', Method: 'External' },
            { Format: 'ass', Method: 'Encode' },
            { Format: 'ssa', Method: 'Encode' },
            { Format: 'pgssub', Method: 'Encode' },
            { Format: 'dvdsub', Method: 'Encode' }
        ]
    };
}
