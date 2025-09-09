
import React from 'react';

interface AudioPlayerProps {
    src: string;
}

const AudioPlayer: React.FC<AudioPlayerProps> = ({ src }) => {
    return (
        <div className="w-full">
            <audio controls className="w-full" key={src}>
                <source src={src} type="audio/wav" />
                Your browser does not support the audio element.
            </audio>
        </div>
    );
};

export default AudioPlayer;
