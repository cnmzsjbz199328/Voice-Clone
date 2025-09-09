import React, { useState, useCallback, useRef } from 'react';
import { generateSpeech } from './services/voiceCloneService';
import { UploadIcon, MicIcon, TextIcon, SparklesIcon, CheckCircleIcon, XCircleIcon, StopCircleIcon, SpeakerWaveIcon } from './components/Icons';
import Loader from './components/Loader';
import AudioPlayer from './components/AudioPlayer';

// Base64 encoded 'Tom.m4a' audio file ("hello, my name is Tom. I can speak English. And I can speak Chinese as well.")
const PRESET_AUDIO_BASE64 = "AAAAGGZ0eXBNNEEgAAAAAE00QSBtcDRhAAAAam1vb3YAAABsbXZoZAAAAAAAAAAAAAAAAAAAA+gAAAI4AAEAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAJhdWRpby1wcm9kdWNlci1saW5lYWdlAAAA+k1hY3JvbWVkaWEgQ29udmVydGVyIFBybyAxNS4wLjAuMTYwAAAAAG10cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAAI4AAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAABkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAI4AAAAAAEAAAAAAG1kaWEAAAAgbWRoZAAAAAAAAAAAAAAAAAAAsoAAAAA7VxwAAAAAAEVFc2RzAAAAA4CAgIAfQAECAgIAAAB5BwAAA+gICAgAAAAAAABgAAAAAAAAAAIAAAACAgICAQAEAgIAAAGJ//+AACQAAAAAAAAADQAAAAECAgAAAAIAAAAYc3R0cwAAAAAAAAABAAADYwAAABAAAAAAc3RzYwAAAAAAAAABAAAAAQAAAAEAAAABAAAAHHN0c3oAAAAAAAAAAAAAADYwAAAA0QAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAABAAAAAQAAAAEAAAAEAAAABAAAAAQAAAAEAAAABAAAAAxyZXNwAAAAAABkc3NpAAAAAANnAQIDBAUGAAAAAAAAAAAAAAJzdGJsAAAAanN0c2QAAAAAAAAAAQAAAG1tcDRhAAAAAAAAAAEAAAAAAAAAAAAAACgAAAAsoAAAAwAAAAABYmVzZHN0eXBlAAAAAAIAAGBzdGNvAAAAAAAAAAEAAAAqAAAAYnVkdGEAAABYbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAbWRpcmFwcGwAAAAAAAAAAAAAAAAndWR0YQAAAFBpbHN0AAAAAiQAAAALY29tLmFwcGxlLnF1aWNrdGltZS5tYWtlAAAAJGRhdGEAAAABAAAAAUNhcHR1cmVkIGJ5IFNlcnZpY2VzAAAAACRkYXRhAAAAAQAAAABBcHBsZQAAACRkYXRhAAAAAQAAAAttYWNzIDE0LjIuMQAA";
const PRESET_AUDIO_FILENAME = 'Tom.m4a';
const PRESET_AUDIO_MIMETYPE = 'audio/mp4';
const PRESET_REFERENCE_TEXT = 'hello, my name is Tom. I can speak English. And I can speak Chinese as well.';


const App: React.FC = () => {
    const [referenceAudio, setReferenceAudio] = useState<File | null>(null);
    const [referenceText, setReferenceText] = useState<string>("This is a test of the text to speech conversion system.");
    const [generatedText, setGeneratedText] = useState<string>("Hello, world! This is a generated voice.");
    const [generatedAudio, setGeneratedAudio] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [isRecording, setIsRecording] = useState<boolean>(false);
    const mediaRecorder = useRef<MediaRecorder | null>(null);
    const audioChunks = useRef<Blob[]>([]);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            setReferenceAudio(file);
            setError(null);
        }
    };

    const handleUsePreset = () => {
        setError(null);
        try {
            // Decode base64 to Blob
            const byteCharacters = atob(PRESET_AUDIO_BASE64);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const audioBlob = new Blob([byteArray], { type: PRESET_AUDIO_MIMETYPE });
            
            // Create a File object from the Blob
            const presetFile = new File([audioBlob], PRESET_AUDIO_FILENAME, { type: PRESET_AUDIO_MIMETYPE });
            
            setReferenceAudio(presetFile);
            setReferenceText(PRESET_REFERENCE_TEXT);
        } catch (err: any) {
            console.error("Error processing preset audio:", err);
            setError("Could not load the preset audio file due to an internal error.");
        }
    };

    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorder.current = new MediaRecorder(stream);
            mediaRecorder.current.ondataavailable = (event) => {
                audioChunks.current.push(event.data);
            };
            mediaRecorder.current.onstop = () => {
                const audioBlob = new Blob(audioChunks.current, { type: 'audio/wav' });
                const audioFile = new File([audioBlob], 'recording.wav', { type: 'audio/wav' });
                setReferenceAudio(audioFile);
                audioChunks.current = [];
            };
            mediaRecorder.current.start();
            setIsRecording(true);
            setError(null);
        } catch (err) {
            console.error("Error starting recording:", err);
            setError("Could not start recording. Please ensure microphone permissions are granted.");
        }
    }, []);

    const stopRecording = useCallback(() => {
        if (mediaRecorder.current && isRecording) {
            mediaRecorder.current.stop();
            setIsRecording(false);
            // Stop all tracks to release the microphone
            mediaRecorder.current.stream.getTracks().forEach(track => track.stop());
        }
    }, [isRecording]);

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!referenceAudio) {
            setError("Please upload or record a reference audio file.");
            return;
        }

        setIsLoading(true);
        setError(null);
        setGeneratedAudio(null);

        try {
            const audioUrl = await generateSpeech({
                refAudio: referenceAudio,
                refText: referenceText,
                genText: generatedText,
                removeSilence: true,
            });
            setGeneratedAudio(audioUrl);
        } catch (e: any) {
            setError(e.message || "An unexpected error occurred.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-base-100 p-4 font-sans">
            <div className="w-full max-w-2xl mx-auto">
                <header className="text-center mb-8">
                    <h1 className="text-4xl font-bold text-brand-primary mb-2">Voice Clone Studio</h1>
                    <p className="text-lg text-content-200">Clone any voice from audio and generate new speech.</p>
                </header>
                
                <form onSubmit={handleSubmit} className="bg-base-200 p-8 rounded-2xl shadow-2xl space-y-6">
                    {/* Step 1: Reference Audio */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="bg-brand-primary text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm">1</div>
                            <h2 className="text-2xl font-semibold text-content-100">Provide Reference Audio</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                           <label htmlFor="file-upload" className="cursor-pointer bg-base-300 hover:bg-brand-light transition-colors duration-300 text-content-100 p-4 rounded-lg flex flex-col items-center justify-center text-center gap-2">
                               <UploadIcon className="w-8 h-8"/>
                               <span>Upload File</span>
                               <input id="file-upload" type="file" accept="audio/*" onChange={handleFileChange} className="hidden" />
                           </label>
                           <button type="button" onClick={isRecording ? stopRecording : startRecording} className={`p-4 rounded-lg flex flex-col items-center justify-center text-center gap-2 transition-colors duration-300 ${isRecording ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-base-300 hover:bg-brand-light text-content-100'}`}>
                               {isRecording ? <StopCircleIcon className="w-8 h-8"/> : <MicIcon className="w-8 h-8"/>}
                               <span>{isRecording ? 'Stop Recording' : 'Record Audio'}</span>
                           </button>
                           <button 
                                type="button" 
                                onClick={handleUsePreset} 
                                className="bg-base-300 hover:bg-brand-light transition-colors duration-300 text-content-100 p-4 rounded-lg flex flex-col items-center justify-center text-center gap-2"
                            >
                                <SpeakerWaveIcon className="w-8 h-8"/>
                                <span>Use Preset</span>
                           </button>
                        </div>
                         {referenceAudio && (
                            <div className="flex items-center gap-2 bg-base-300 p-3 rounded-md">
                                <CheckCircleIcon className="w-6 h-6 text-green-400"/>
                                <span className="text-content-200 text-sm truncate">{referenceAudio.name}</span>
                                <button type="button" onClick={() => setReferenceAudio(null)} className="ml-auto text-red-400 hover:text-red-600">
                                    <XCircleIcon className="w-5 h-5"/>
                                </button>
                            </div>
                        )}
                    </div>
                    
                    {/* Step 2: Reference Text */}
                     <div className="space-y-3">
                        <div className="flex items-center gap-3">
                            <div className="bg-brand-primary text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm">2</div>
                            <h2 className="text-2xl font-semibold text-content-100">Reference Text</h2>
                        </div>
                        <div className="relative">
                            <TextIcon className="w-5 h-5 absolute top-3.5 left-3 text-content-200" />
                             <textarea
                                value={referenceText}
                                onChange={(e) => setReferenceText(e.target.value)}
                                placeholder="Enter the text spoken in the reference audio..."
                                className="w-full bg-base-300 text-content-100 p-3 pl-10 rounded-md border border-base-300 focus:ring-2 focus:ring-brand-primary focus:outline-none transition"
                                rows={3}
                                required
                            />
                        </div>
                    </div>
                    
                    {/* Step 3: Text to Generate */}
                     <div className="space-y-3">
                         <div className="flex items-center gap-3">
                            <div className="bg-brand-primary text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm">3</div>
                            <h2 className="text-2xl font-semibold text-content-100">Text to Generate</h2>
                        </div>
                        <div className="relative">
                            <SparklesIcon className="w-5 h-5 absolute top-3.5 left-3 text-content-200" />
                            <textarea
                                value={generatedText}
                                onChange={(e) => setGeneratedText(e.target.value)}
                                placeholder="Enter the text you want to generate speech for..."
                                className="w-full bg-base-300 text-content-100 p-3 pl-10 rounded-md border border-base-300 focus:ring-2 focus:ring-brand-primary focus:outline-none transition"
                                rows={3}
                                required
                            />
                        </div>
                    </div>

                    {/* Generate Button & Output */}
                    <div className="space-y-4 pt-2">
                        <button 
                            type="submit" 
                            className="w-full bg-brand-primary hover:bg-brand-dark text-white font-bold py-3 px-4 rounded-lg disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors duration-300"
                            disabled={isLoading}
                        >
                            {isLoading ? <Loader className="w-6 h-6" /> : <SparklesIcon className="w-6 h-6" />}
                            <span>{isLoading ? 'Generating Voice...' : 'Generate Speech'}</span>
                        </button>

                        {error && (
                            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-md relative" role="alert">
                                <strong className="font-bold">Error: </strong>
                                <span className="block sm:inline">{error}</span>
                            </div>
                        )}

                        {generatedAudio && !isLoading && (
                            <div className="space-y-3">
                                <h3 className="text-xl font-semibold text-content-100 text-center">Generated Audio</h3>
                                <AudioPlayer src={generatedAudio} />
                            </div>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
};

export default App;