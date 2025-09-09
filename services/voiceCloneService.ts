import { Client } from "@gradio/client";

// A type alias for the predict function's return type for clarity.
// The type from the `@gradio/client` library is too strict, causing a type mismatch.
// Relaxing the type of `data` to `any` allows the assignment, and the runtime checks below ensure type safety.
type GradioPrediction = { data: any };

interface GenerateSpeechParams {
    refAudio: File | string;
    refText: string;
    genText: string;
    removeSilence: boolean;
}

/**
 * Connects to the Gradio API to generate speech by cloning a voice.
 * @param {GenerateSpeechParams} params - The parameters for speech generation.
 * @returns {Promise<string>} A promise that resolves to the URL of the generated audio file.
 */
export const generateSpeech = async ({
    refAudio,
    refText,
    genText,
    removeSilence,
}: GenerateSpeechParams): Promise<string> => {
    try {
        // Establishes a connection to the specific Gradio Space
        const client = await Client.connect("mrfakename/E2-F5-TTS", {});
        
        // Calls the '/predict' endpoint with the necessary parameters
        const result: GradioPrediction = await client.predict("/predict", {
            ref_audio: refAudio,
            ref_text: refText,
            gen_text: genText,
            remove_silence: removeSilence,
        });

        // Type-safe check to extract the audio URL from the API response
        if (
            typeof result.data === 'object' &&
            result.data !== null &&
            Array.isArray(result.data) &&
            result.data.length > 0 &&
            typeof result.data[0] === 'object' &&
            result.data[0] !== null &&
            'url' in result.data[0] &&
            typeof result.data[0].url === 'string'
        ) {
            return result.data[0].url;
        }

        // If the response format is unexpected, throw a specific error
        throw new Error("Invalid response format from API. Could not find audio URL.");

    } catch (e) {
        console.error("Error generating speech:", e);

        let errorMessage = "An unknown error occurred while generating speech.";

        if (e instanceof Error) {
            // Keep the original error message if it's already an Error object.
            errorMessage = e.message;
        } else if (typeof e === 'object' && e !== null) {
            // Handle Gradio's status object which indicates a failure on their end.
            if ('stage' in e && (e as { stage: string }).stage === 'error') {
                errorMessage = "The voice generation service failed. This can happen with very short audio clips (under 3 seconds) or noisy recordings. Please try a different reference audio.";
            } else {
                // For other objects, try to serialize them for debugging.
                try {
                    errorMessage = `An unexpected error object was returned from the service: ${JSON.stringify(e)}`;
                } catch {
                    errorMessage = "An unexpected, non-serializable error object was returned from the service.";
                }
            }
        } else if (e) {
            // Handle other primitive types that might be thrown.
            errorMessage = String(e);
        }
        
        // Always throw a proper Error object for the UI to handle consistently.
        throw new Error(errorMessage);
    }
};