from google import genai
import assemblyai as aai
import tempfile
import os
import logging
import warnings
import pandas as pd
import matplotlib.pyplot as plt
import json
import re
from typing import Dict, List, Tuple, Any
import PyPDF2
from functools import partial
import numpy as np
from io import BytesIO
import cv2
from PIL import Image
from moviepy.video.io.VideoFileClip import VideoFileClip
from moviepy.audio.io.AudioFileClip import AudioFileClip
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
import streamlit as st
from concurrent.futures import ThreadPoolExecutor, as_completed
from deep_translator import GoogleTranslator

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# --- Gemini API Setup (for all text generation) ---
GEMINI_API_KEY = "AIzaSyDY6RBFV28bQ42Mo3uiUw2YoUYyCkFbYCM"
MODEL_NAME ="Gemini 2.5 Flash"  # Replace with your actual Gemini model name
client = genai.Client(api_key=GEMINI_API_KEY)

# --- AssemblyAI Setup (for transcription) ---
aai.settings.api_key = "df81d6de9fea4b87827b0a7fcf5a505a"

# Cache for API responses
if 'api_cache' not in st.session_state:
    st.session_state.api_cache = {}

class APICache:
    def __init__(self):
        self.cache: Dict[str, Any] = {}
    def get(self, key: str) -> Any:
        return self.cache.get(key)
    def set(self, key: str, value: Any) -> None:
        self.cache[key] = value
    def clear(self) -> None:
        self.cache.clear()

api_cache = APICache()

# --- Gemini Text Generation Function ---
@st.cache_resource
def get_gemini_response(prompt: str, model: str = MODEL_NAME) -> str:
    """
    Get a text generation response from Gemini with caching.
    Combines a system instruction with the user prompt.
    """
    cache_key = f"{model}:{prompt}"
    cached_response = api_cache.get(cache_key)
    if cached_response:
        return cached_response

    try:
        system_message = (
            "You are a helpful assistant skilled in analyzing communication, "
            "business discussions, and meeting content. Always respond in valid JSON format when JSON is requested."
        )
        full_prompt = f"{system_message}\n\n{prompt}"
        response = client.models.generate_content(
            model=model,
            contents=[full_prompt],
            config=genai.types.GenerateContentConfig(
                max_output_tokens=1000,
                temperature=0.7
            )
        )
        result = response.text
        api_cache.set(cache_key, result)
        return result
    except Exception as e:
        logger.error(f"Gemini API error: {str(e)}")
        raise

# --- PDF Generation ---
def generate_pdf_in_memory(text: str, file_name: str) -> bytes:
    """
    Generate a PDF file from transcription text and return it as bytes.
    Uses reportlab and PyPDF2.
    """
    temp_buffer = BytesIO()
    c = canvas.Canvas(temp_buffer, pagesize=letter)
    y_position = 750
    line_height = 14
    words = text.split()
    current_line = []
    for word in words:
        current_line.append(word)
        if c.stringWidth(' '.join(current_line), "Helvetica", 12) > 500:
            current_line.pop()
            c.setFont("Helvetica", 12)
            c.drawString(50, y_position, ' '.join(current_line))
            y_position -= line_height
            current_line = [word]
            if y_position < 50:
                c.showPage()
                y_position = 750
                c.setFont("Helvetica", 12)
    if current_line:
        c.drawString(50, y_position, ' '.join(current_line))
    c.save()
    temp_buffer.seek(0)
    output_pdf = PyPDF2.PdfWriter()
    temp_pdf = PyPDF2.PdfReader(temp_buffer)
    for page in temp_pdf.pages:
        output_pdf.add_page(page)
    output_buffer = BytesIO()
    output_pdf.write(output_buffer)
    output_buffer.seek(0)
    return output_buffer

# --- Transcription using AssemblyAI ---
@st.cache_data
def transcribe_video(video_file):
    """
    Transcribe a video/audio file using AssemblyAI with retry logic.
    """
    max_retries = 3
    retry_count = 0
    while retry_count < max_retries:
        try:
            progress_bar = st.progress(0)
            st.write("Starting transcription...")
            with tempfile.NamedTemporaryFile(delete=False, suffix='.mp4') as tmp_video_file:
                tmp_video_file.write(video_file.read())
                video_path = tmp_video_file.name
            progress_bar.progress(0.2)
            st.write("Extracting audio...")
            with tempfile.NamedTemporaryFile(delete=False, suffix='.mp3') as tmp_audio_file:
                audio_path = tmp_audio_file.name
                try:
                    video = VideoFileClip(video_path)
                    audio = video.audio
                except:
                    progress_bar.progress(0.5)
                    st.write("Processing audio directly...")
                    transcriber = aai.Transcriber()
                    transcript_obj = transcriber.transcribe(video_path)
                    transcript = transcript_obj.text
                    progress_bar.progress(1.0)
                    st.success("Transcription completed!")
                    return transcript, video_path
                audio.write_audiofile(audio_path)
                audio.close()
                try:
                    video.close()
                except:
                    pass
            progress_bar.progress(0.5)
            st.write("Processing audio...")
            transcriber = aai.Transcriber()
            transcript_obj = transcriber.transcribe(audio_path)
            transcript = transcript_obj.text
            progress_bar.progress(1.0)
            st.success("Transcription completed!")
            print(transcript)
            return transcript, video_path
        except Exception as e:
            retry_count += 1
            if retry_count == max_retries:
                st.warning("Having trouble processing the file. Please try uploading again.")
                return None, None
            if 'video_path' in locals() and os.path.exists(video_path):
                os.unlink(video_path)
            if 'audio_path' in locals() and os.path.exists(audio_path):
                os.unlink(audio_path)
            video_file.seek(0)
            continue
        finally:
            if 'video_path' in locals() and os.path.exists(video_path):
                os.unlink(video_path)
            if 'audio_path' in locals() and os.path.exists(audio_path):
                os.unlink(audio_path)

# --- Analysis Functions using Gemini ---
def clean_json_response(response: str) -> str:
    """
    Remove markdown code fences (e.g., ```json and ```) from the response.
    """
    response = response.strip()
    # Remove starting markdown code fence if present
    if response.startswith("```json"):
        response = response[len("```json"):].strip()
    # Remove ending markdown code fence if present
    if response.endswith("```"):
        response = response[:-3].strip()
    return response


@st.cache_data
def analyze_text_with_gemini(text: str, analysis_type: str) -> dict:
    """
    Perform analysis (sentiment, emotion, or business parameters) on text using Gemini.
    The prompt instructs Gemini to provide valid JSON without any markdown formatting.
    """
    prompts = {
        'sentiment': (
            "Analyze the sentiment of the following text. "
            "Provide a valid JSON response without markdown formatting (no triple backticks). "
            "The JSON must be exactly in this format, nothing else:\n\n"
            "{\n"
            '    "score": (number between -1 and 1),\n'
            '    "label": "positive/negative/neutral",\n'
            '    "confidence": (number between 0 and 1),\n'
            '    "explanation": "brief explanation"\n'
            "}"
        ),
        'emotion': (
            "Analyze the emotional content of the following text. "
            "Provide a valid JSON response without markdown formatting (no triple backticks). "
            "The JSON must be exactly in this format, nothing else:\n\n"
            "{\n"
            '    "primary_emotion": "emotion name",\n'
            '    "secondary_emotion": "emotion name",\n'
            '    "intensity": (number between 0 and 1),\n'
            '    "explanation": "brief explanation"\n'
            "}"
        ),
        'parameters': (
            "Analyze the following text for business communication parameters. "
            "Provide a valid JSON response without markdown formatting (no triple backticks). "
            "The JSON must be exactly in this format, nothing else:\n\n"
            "{\n"
            '    "trust_building": (score 0-10),\n'
            '    "gap_identification": (score 0-10),\n'
            '    "revenue_focus": (score 0-10),\n'
            '    "communication_clarity": (score 0-10),\n'
            '    "closing_ability": (score 0-10),\n'
            '    "question_quality": (score 0-10),\n'
            '    "value_driven": (score 0-10),\n'
            '    "imagination": (score 0-10),\n'
            '    "transparency": (score 0-10),\n'
            '    "reporting_awareness": (score 0-10),\n'
            '    "human_touch": (score 0-10),\n'
            '    "thought_leadership": (score 0-10),\n'
            '    "key_strengths": ["list of top 3 strengths"],\n'
            '    "improvement_areas": ["list of top 3 areas"]\n'
            "}"
        )
    }

    try:
        prompt = f"{prompts[analysis_type]}\n\nText to analyze:\n{text}"
        response = get_gemini_response(prompt)
        # Clean the response to remove any markdown formatting
        response = clean_json_response(response)
        try:
            result = json.loads(response)
            return validate_analysis_result(result, analysis_type)
        except json.JSONDecodeError:
            logger.error(f"Invalid JSON response: {response}")
            return create_default_analysis_result(analysis_type)
    except Exception as e:
        logger.error(f"Analysis error: {str(e)}")
        return create_default_analysis_result(analysis_type)


def validate_analysis_result(result: dict, analysis_type: str) -> dict:
    default_result = create_default_analysis_result(analysis_type)
    if not isinstance(result, dict):
        return default_result
    for key in default_result.keys():
        if key not in result:
            result[key] = default_result[key]
    if analysis_type == 'parameters':
        for key in result:
            if key not in ['key_strengths', 'improvement_areas']:
                try:
                    result[key] = float(result[key])
                    result[key] = max(0, min(10, result[key]))
                except (ValueError, TypeError):
                    result[key] = default_result[key]
    return result

def create_default_analysis_result(analysis_type: str) -> dict:
    if analysis_type == 'parameters':
        return {
            'trust_building': 5,
            'gap_identification': 5,
            'revenue_focus': 5,
            'communication_clarity': 5,
            'closing_ability': 5,
            'question_quality': 5,
            'value_driven': 5,
            'imagination': 5,
            'transparency': 5,
            'reporting_awareness': 5,
            'human_touch': 5,
            'thought_leadership': 5,
            'key_strengths': ["Communication", "Technical Skills", "Adaptability"],
            'improvement_areas': ["Leadership", "Project Management", "Innovation"]
        }
    elif analysis_type == 'sentiment':
        return {
            'score': 0,
            'label': 'neutral',
            'confidence': 0.5,
            'explanation': 'Unable to determine sentiment'
        }
    elif analysis_type == 'emotion':
        return {
            'primary_emotion': 'neutral',
            'secondary_emotion': 'neutral',
            'intensity': 0.5,
            'explanation': 'Unable to determine emotion'
        }
    return {}

@st.cache_data
def chunk_text(text: str, max_tokens: int = 4000) -> List[str]:
    """
    Split text into chunks suitable for API processing.
    """
    words = text.split()
    chunks = []
    current_chunk = []
    current_length = 0
    for word in words:
        word_length = len(word) + 1
        if current_length + word_length > max_tokens:
            chunks.append(' '.join(current_chunk))
            current_chunk = [word]
            current_length = word_length
        else:
            current_chunk.append(word)
            current_length += word_length
    if current_chunk:
        chunks.append(' '.join(current_chunk))
    return chunks

def analyze_transcript(transcript: str, audio_path: str = None) -> dict:
    """
    Comprehensive transcript analysis using Gemini.
    """
    chunks = chunk_text(transcript)
    with ThreadPoolExecutor() as executor:
        sentiment_future = executor.submit(
            partial(analyze_text_with_gemini, chunks[0], 'sentiment'))
        emotion_future = executor.submit(
            partial(analyze_text_with_gemini, chunks[0], 'emotion'))
        parameter_futures = []
        for chunk in chunks:
            parameter_futures.append(
                executor.submit(partial(analyze_text_with_gemini, chunk, 'parameters'))
            )
        sentiment = sentiment_future.result()
        emotion = emotion_future.result()
        parameter_results = [future.result() for future in parameter_futures]
    aggregated_parameters = {
        'trust_building': 0,
        'gap_identification': 0,
        'revenue_focus': 0,
        'communication_clarity': 0,
        'closing_ability': 0,
        'question_quality': 0,
        'value_driven': 0,
        'imagination': 0,
        'transparency': 0,
        'reporting_awareness': 0,
        'human_touch': 0,
        'thought_leadership': 0
    }
    for result in parameter_results:
        for key in aggregated_parameters:
            aggregated_parameters[key] += result.get(key, 0)
    num_chunks = len(parameter_results)
    for key in aggregated_parameters:
        aggregated_parameters[key] /= num_chunks
    return {
        'sentiment': sentiment,
        'emotion': emotion,
        'parameters': aggregated_parameters,
        'key_strengths': parameter_results[0]['key_strengths'],
        'improvement_areas': parameter_results[0]['improvement_areas']
    }

def compare_with_benchmark(user_analysis: dict, benchmark_analysis: dict) -> dict:
    """
    Compare analysis results with benchmark data.
    """
    try:
        if not user_analysis or not benchmark_analysis:
            raise ValueError("Missing analysis data")
        if 'parameters' not in user_analysis or 'parameters' not in benchmark_analysis:
            raise ValueError("Invalid analysis structure")
        comparison = {}
        for param in user_analysis['parameters']:
            if param in benchmark_analysis['parameters']:
                user_score = float(user_analysis['parameters'][param])
                benchmark_score = float(benchmark_analysis['parameters'][param])
                comparison[param] = {
                    'user_score': user_score,
                    'benchmark_score': benchmark_score,
                    'difference': user_score - benchmark_score,
                    'percentage_match': (1 - abs(user_score - benchmark_score) / 10) * 100
                }
        valid_comparisons = [item for item in comparison.values() if all(
            isinstance(v, (int, float)) for v in item.values()
        )]
        if valid_comparisons:
            comparison['overall'] = {
                'average_difference': sum(item['difference'] for item in valid_comparisons) / len(valid_comparisons),
                'average_match': sum(item['percentage_match'] for item in valid_comparisons) / len(valid_comparisons),
                'key_strengths': [param for param in comparison if comparison[param]['difference'] > 0][:3],
                'improvement_areas': [param for param in comparison if comparison[param]['difference'] < 0][:3]
            }
        else:
            comparison['overall'] = {
                'average_difference': 0,
                'average_match': 0,
                'key_strengths': [],
                'improvement_areas': []
            }
        return comparison
    except Exception as e:
        logger.error(f"Comparison error: {str(e)}")
        st.error(f"Error during comparison: {str(e)}")
        return None

def process_benchmark_file(benchmark_file):
    """
    Process a benchmark file.
    """
    try:
        file_extension = benchmark_file.name.split('.')[-1].lower()
        if file_extension == 'pdf':
            text = extract_text_from_pdf(benchmark_file)
            audio_path = None
        else:
            text, audio_path = transcribe_video(benchmark_file)
        if not text:
            raise ValueError("Failed to extract text from benchmark file")
        analysis_results = analyze_transcript(text, audio_path)
        if not analysis_results:
            raise ValueError("Failed to analyze benchmark text")
        return analysis_results
    except Exception as e:
        logger.error(f"Benchmark processing error: {str(e)}")
        st.error(f"Error processing benchmark file: {str(e)}")
        return None

@st.cache_data
def summarize_with_gemini(text: str, max_length: int = 1000) -> str:
    """
    Summarize text using Gemini.
    """
    chunks = chunk_text(text)
    summaries = []
    try:
        for chunk in chunks:
            prompt = f"""Summarize the following text concisely while maintaining key information and insights:
            
            {chunk}
            
            Provide a clear and structured summary."""
            summary = get_gemini_response(prompt, model=MODEL_NAME)
            summaries.append(summary)
        if len(summaries) > 1:
            combined = " ".join(summaries)
            final_prompt = f"Consolidate this text into a coherent summary of maximum {max_length} characters:\n\n{combined}"
            return get_gemini_response(final_prompt, model=MODEL_NAME)
        return summaries[0]
    except Exception as e:
        logger.error(f"Summarization error: {str(e)}")
        return None

@st.cache_data
def translate_with_gemini(text: str, target_language: str) -> str:
    """
    Translate text using Gemini.
    """
    chunks = chunk_text(text)
    translations = []
    try:
        for chunk in chunks:
            prompt = f"""Translate the following text to {target_language}. Provide a natural and fluent translation. Maintain the tone and context:
            
            {chunk}
            
            """
            translation = get_gemini_response(prompt, model=MODEL_NAME)
            translations.append(translation)
        return " ".join(translations)
    except Exception as e:
        logger.error(f"Translation error: {str(e)}")
        return None

@st.cache_data
def google_translate_fallback(text: str, target_language: str) -> str:
    """
    Fallback translation using Google Translator.
    """
    try:
        translator = GoogleTranslator(source='auto', target=target_language)
        chunks = chunk_text(text, max_tokens=5000)
        with ThreadPoolExecutor() as executor:
            futures = [executor.submit(translator.translate, chunk) for chunk in chunks]
            translated_chunks = [future.result() for future in as_completed(futures)]
        return ' '.join(translated_chunks)
    except Exception as e:
        logger.error(f"Google Translation error: {str(e)}")
        return None

def extract_text_from_pdf(pdf_file) -> str:
    """
    Extract text from a PDF.
    """
    try:
        pdf_text = ""
        pdf_reader = PyPDF2.PdfReader(BytesIO(pdf_file.read()))
        with ThreadPoolExecutor() as executor:
            futures = [executor.submit(lambda p: p.extract_text(), page) for page in pdf_reader.pages]
            texts = [future.result() for future in as_completed(futures)]
            pdf_text = " ".join(texts)
        pdf_text = re.sub(r'\s+', ' ', pdf_text).strip()
        return pdf_text
    except Exception as e:
        logger.error(f"PDF extraction error: {str(e)}")
        return None

class ProgressTracker:
    """
    Simple progress tracker.
    """
    def __init__(self, total_steps: int, description: str = "Processing"):
        self.progress_bar = st.progress(0)
        self.status_text = st.empty()
        self.total_steps = total_steps
        self.current_step = 0
        self.description = description
    def update(self, step: int = None, status: str = None):
        if step is not None:
            self.current_step = step
        else:
            self.current_step += 1
        progress = min(self.current_step / self.total_steps, 1.0)
        self.progress_bar.progress(progress)
        if status:
            self.status_text.text(f"{self.description}: {status}")
    def complete(self, success: bool = True):
        if success:
            self.progress_bar.progress(1.0)
            self.status_text.text(f"{self.description}: Completed")
        else:
            self.status_text.text(f"{self.description}: Failed")

def process_file_upload(uploaded_file, file_type: str) -> Tuple[str, str]:
    """
    Process an uploaded file with progress tracking.
    """
    try:
        progress = ProgressTracker(3, "Processing file")
        if file_type == 'pdf':
            progress.update(status="Extracting text from PDF")
            text = extract_text_from_pdf(uploaded_file)
            audio_path = None
        else:
            progress.update(status="Starting transcription")
            text, audio_path = transcribe_video(uploaded_file)
        if text:
            progress.update(status="Processing content")
            text = re.sub(r'\s+', ' ', text).strip()
            pdf_bytes = generate_pdf_in_memory(text, uploaded_file.name)
            st.session_state['Uploaded_Transcription'] = {
                "name": "Transcription.pdf",
                "file": pdf_bytes
            }
            progress.complete()
            return text, audio_path
        else:
            progress.complete(success=False)
            return None, None
    except Exception as e:
        logger.error(f"File processing error: {str(e)}")
        if 'progress' in locals():
            progress.complete(success=False)
        return None, None

@st.cache_data
def create_simple_thumbnail(file) -> Image.Image:
    """
    Create a thumbnail for video/image files.
    """
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix='.png') as tmp_file:
            tmp_file.write(file.read())
            tmp_file.flush()
            image = Image.open(tmp_file.name)
            image.thumbnail((300, 300))
            return image
    except Exception as e:
        logger.error(f"Thumbnail creation error: {str(e)}")
        return None
    finally:
        if 'tmp_file' in locals():
            os.unlink(tmp_file.name)

def display_analysis_table(analyses: dict):
    """
    Display analysis results in a table.
    """
    table_data = []
    for param, scores in analyses['parameters'].items():
        table_data.append({
            "Parameter": param.replace('_', ' ').title(),
            "Score": f"{scores:.1f}/10",
            "Performance": "✅ Strong" if scores >= 7 else "⚠️ Needs Improvement" if scores >= 5 else "❌ Weak"
        })
    df = pd.DataFrame(table_data)
    st.table(df)

def create_comparison_visualizations(comparison_results: dict):
    """
    Create visualizations for benchmark comparison.
    """
    params = [p for p in comparison_results.keys() if p != 'overall']
    user_scores = [comparison_results[param]['user_score'] for param in params]
    benchmark_scores = [comparison_results[param]['benchmark_score'] for param in params]
    fig = plt.figure(figsize=(15, 10))
    # Radar Chart
    ax1 = fig.add_subplot(121, projection='polar')
    angles = np.linspace(0, 2*np.pi, len(params), endpoint=False)
    angles = np.concatenate((angles, [angles[0]]))
    user_scores_plot = np.concatenate((user_scores, [user_scores[0]]))
    benchmark_scores_plot = np.concatenate((benchmark_scores, [benchmark_scores[0]]))
    ax1.plot(angles, user_scores_plot, 'o-', linewidth=2, label='Your Score')
    ax1.plot(angles, benchmark_scores_plot, 'o-', linewidth=2, label='Benchmark')
    ax1.fill(angles, user_scores_plot, alpha=0.25)
    ax1.set_xticks(angles[:-1])
    ax1.set_xticklabels([p.replace('_', '\n') for p in params], size=8)
    ax1.set_ylim(0, 10)
    ax1.grid(True)
    ax1.legend(loc='upper right', bbox_to_anchor=(0.1, 0.1))
    # Bar Chart
    ax2 = fig.add_subplot(122)
    x = np.arange(len(params))
    width = 0.35
    ax2.bar(x - width/2, user_scores, width, label='Your Score')
    ax2.bar(x + width/2, benchmark_scores, width, label='Benchmark')
    ax2.set_ylabel('Score')
    ax2.set_title('Score Comparison')
    ax2.set_xticks(x)
    ax2.set_xticklabels([p.replace('_', '\n') for p in params], rotation=45, ha='right')
    ax2.legend()
    ax2.grid(True, alpha=0.3)
    plt.tight_layout()
    return fig

def analyze_selected_parameters(analysis_results: dict, selected_params: list) -> dict:
    """
    Filter analysis results for the selected parameters.
    """
    if not analysis_results or 'parameters' not in analysis_results:
        return None
    filtered_results = {
        'parameters': {param: analysis_results['parameters'][param]
                       for param in selected_params if param in analysis_results['parameters']},
        'sentiment': analysis_results.get('sentiment'),
        'emotion': analysis_results.get('emotion'),
        'key_strengths': [s for s in analysis_results.get('key_strengths', []) if s in selected_params],
        'improvement_areas': [a for a in analysis_results.get('improvement_areas', []) if a in selected_params]
    }
    return filtered_results

def main():
    st.title("Talent Assessment")
    if 'transcriptions' not in st.session_state:
        st.session_state.transcriptions = {}
    if 'analyses' not in st.session_state:
        st.session_state.analyses = {}
    if 'benchmark_analysis' not in st.session_state:
        st.session_state.benchmark_analysis = None
    if 'comparison_results' not in st.session_state:
        st.session_state.comparison_results = None

    # Sidebar
    with st.sidebar:
        st.header("Settings")
        uploaded_file = st.file_uploader("Choose a meeting recording file", type=["mp4", "avi", "mov", "wav", "mp3", "pdf"])
        benchmark_file = st.file_uploader("Upload benchmark file", type=["mp4", "avi", "mov", "wav", "mp3", "pdf"])
        if uploaded_file is not None:
            st.session_state['uploaded_video'] = uploaded_file
        languages = {
            'English': 'en', 'French': 'fr', 'Spanish': 'es', 'German': 'de',
            'Bengali': 'bn', 'Japanese': 'ja', 'Chinese (Simplified)': 'zh-CN'
        }
        target_language = st.selectbox("Select language for translation", list(languages.keys()))
        translation_model = st.radio("Choose translation model", ["gemini", "Google Translator"])
        st.markdown("---")
        st.subheader("Parameter Selection")
        available_parameters = [
            "trust_building", "gap_identification", "revenue_focus", "communication_clarity",
            "closing_ability", "question_quality", "value_driven", "imagination",
            "transparency", "reporting_awareness", "human_touch", "thought_leadership"
        ]
        selected_params = st.multiselect(
            "Select parameters to analyze:",
            options=available_parameters,
            default=available_parameters,
            format_func=lambda x: x.replace('_', ' ').title()
        )

    # Main content area
    if uploaded_file:
        col1, col2, col3 = st.columns([1, 2, 1])
        with col2:
            st.write("File Preview")
            file_extension = uploaded_file.name.split('.')[-1].lower()
            if file_extension in ['mp4', 'avi', 'mov']:
                st.video(uploaded_file)
            elif file_extension in ['wav', 'mp3']:
                st.audio(uploaded_file)
            elif file_extension == 'pdf':
                st.write(f"PDF file uploaded: {uploaded_file.name}")
            thumbnail = create_simple_thumbnail(uploaded_file)
            if thumbnail:
                st.image(thumbnail, caption="File Thumbnail", use_column_width=True)
        if uploaded_file.name not in st.session_state.transcriptions:
            with st.spinner("Processing file..."):
                text, audio_path = process_file_upload(
                    uploaded_file,
                    'pdf' if file_extension == 'pdf' else 'audio_video'
                )
                if text:
                    st.session_state.transcriptions[uploaded_file.name] = (text, audio_path)
                    st.success("File processing completed!")
                    analysis_results = analyze_transcript(text, audio_path)
                    if analysis_results:
                        st.session_state.analyses[uploaded_file.name] = analysis_results
                        st.success("Analysis completed!")
                else:
                    st.error("Processing failed. Please try again.")
        if uploaded_file.name in st.session_state.analyses and selected_params:
            st.subheader("Analysis Results")
            filtered_analysis = analyze_selected_parameters(
                st.session_state.analyses[uploaded_file.name],
                selected_params
            )
            if filtered_analysis:
                analysis_tabs = st.tabs(["Parameters", "Sentiment", "Emotion"])
                with analysis_tabs[0]:
                    st.write("### Parameter Scores")
                    display_analysis_table(filtered_analysis)
                    fig, ax = plt.subplots(figsize=(10, 6))
                    params = list(filtered_analysis['parameters'].keys())
                    scores = list(filtered_analysis['parameters'].values())
                    bars = ax.bar(params, scores)
                    ax.set_ylim(0, 10)
                    ax.set_ylabel('Score')
                    ax.set_title('Parameter Analysis Scores')
                    plt.xticks(rotation=45, ha='right')
                    for bar in bars:
                        height = bar.get_height()
                        ax.text(bar.get_x() + bar.get_width()/2., height,
                                f'{height:.1f}', ha='center', va='bottom')
                    plt.tight_layout()
                    st.pyplot(fig)
                with analysis_tabs[1]:
                    if filtered_analysis['sentiment']:
                        st.write("### Sentiment Analysis")
                        st.write(f"**Score:** {filtered_analysis['sentiment']['score']:.2f}")
                        st.write(f"**Label:** {filtered_analysis['sentiment']['label']}")
                        st.write(f"**Confidence:** {filtered_analysis['sentiment']['confidence']:.2f}")
                        st.write(f"**Explanation:** {filtered_analysis['sentiment']['explanation']}")
                        st.session_state['Attitude'] = filtered_analysis['sentiment']['label']
                        st.session_state['Confidence'] = filtered_analysis['sentiment']['confidence']
                with analysis_tabs[2]:
                    if filtered_analysis['emotion']:
                        st.write("### Emotion Analysis")
                        st.write(f"**Primary Emotion:** {filtered_analysis['emotion']['primary_emotion']}")
                        st.write(f"**Secondary Emotion:** {filtered_analysis['emotion']['secondary_emotion']}")
                        st.write(f"**Intensity:** {filtered_analysis['emotion']['intensity']:.2f}")
                        st.write(f"**Explanation:** {filtered_analysis['emotion']['explanation']}")
                        st.session_state['Attitude2'] = filtered_analysis['emotion']['primary_emotion']
                        st.session_state['Attitude3'] = filtered_analysis['emotion']['secondary_emotion']
        if st.button("Translate and Summarize"):
            with st.spinner("Translating and summarizing..."):
                text = st.session_state.transcriptions[uploaded_file.name][0]
                summary = summarize_with_gemini(text)
                if translation_model == "gemini":
                    translation = translate_with_gemini(summary, languages[target_language])
                else:
                    translation = google_translate_fallback(summary, languages[target_language])
                if translation:
                    st.subheader("Summary and Translation")
                    st.write("**English Summary:**")
                    st.write(summary)
                    st.write(f"**{target_language} Translation:**")
                    st.write(translation)
        if uploaded_file and benchmark_file:
            st.sidebar.markdown("---")
            st.sidebar.subheader("Benchmark Analysis")
            if benchmark_file.name not in st.session_state.transcriptions:
                with st.spinner("Processing benchmark file..."):
                    bench_file_extension = benchmark_file.name.split('.')[-1].lower()
                    bench_text, bench_audio_path = process_file_upload(
                        benchmark_file,
                        'pdf' if bench_file_extension == 'pdf' else 'audio_video'
                    )
                    if bench_text:
                        st.session_state.transcriptions[benchmark_file.name] = (bench_text, bench_audio_path)
                        benchmark_analysis = analyze_transcript(bench_text, bench_audio_path)
                        if benchmark_analysis:
                            st.session_state.benchmark_analysis = benchmark_analysis
                            st.success("Benchmark analysis completed!")
                        else:
                            st.error("Benchmark analysis failed.")
            if st.sidebar.button("Compare with Benchmark", key="compare_benchmark"):
                with st.spinner("Processing benchmark comparison..."):
                    try:
                        current_analysis = analyze_selected_parameters(
                            st.session_state.analyses[uploaded_file.name],
                            selected_params
                        )
                        benchmark_analysis = analyze_selected_parameters(
                            st.session_state.benchmark_analysis,
                            selected_params
                        )
                        if not current_analysis or not benchmark_analysis:
                            st.error("Analysis data not available for selected parameters.")
                            return
                        comparison_results = compare_with_benchmark(
                            current_analysis,
                            benchmark_analysis
                        )
                        if not comparison_results:
                            st.error("Comparison failed. Please check the analysis results.")
                            return
                        st.session_state.comparison_results = comparison_results
                        st.subheader("Talent Management Results")
                        tab1, tab2, tab3 = st.tabs(["Score Comparison", "Visualization", "Detailed Analysis"])
                        with tab1:
                            comparison_data = [
                                {
                                    "Parameter": param.replace('_', ' ').title(),
                                    "Your Score": f"{comparison_results[param]['user_score']:.1f}",
                                    "Benchmark Score": f"{comparison_results[param]['benchmark_score']:.1f}",
                                    "Difference": f"{comparison_results[param]['difference']:.1f}",
                                    "Match %": f"{comparison_results[param]['percentage_match']:.1f}%"
                                }
                                for param in comparison_results if param != 'overall'
                            ]
                            if comparison_data:
                                comparison_df = pd.DataFrame(comparison_data)
                                st.table(comparison_df)
                            else:
                                st.warning("No comparison data available.")
                        with tab2:
                            fig = create_comparison_visualizations(comparison_results)
                            st.pyplot(fig)
                        with tab3:
                            st.write("### Overall Analysis")
                            st.write(f"**Average Match Rate:** {comparison_results['overall']['average_match']:.1f}%")
                            col1, col2 = st.columns(2)
                            with col1:
                                st.write("#### Key Strengths")
                                for strength in comparison_results['overall']['key_strengths']:
                                    st.write(f"✅ {strength.replace('_', ' ').title()}")
                                    score_diff = comparison_results[strength]['difference']
                                    st.write(f"   *{score_diff:.1f} points above benchmark*")
                            with col2:
                                st.write("#### Areas for Improvement")
                                for area in comparison_results['overall']['improvement_areas']:
                                    st.write(f"⚠️ {area.replace('_', ' ').title()}")
                                    score_diff = abs(comparison_results[area]['difference'])
                                    st.write(f"   *{score_diff:.1f} points below benchmark*")
                    except Exception as e:
                        logger.error(f"Benchmark comparison error: {str(e)}")
                        st.error(f"Error during benchmark comparison: {str(e)}")
            if st.sidebar.button("Clear Benchmark", key="clear_benchmark"):
                if 'benchmark_analysis' in st.session_state:
                    del st.session_state.benchmark_analysis
                if 'comparison_results' in st.session_state:
                    del st.session_state.comparison_results
                st.success("Benchmark data cleared!")
                st.experimental_rerun()
    if st.sidebar.button("Clear All Data"):
        for key in list(st.session_state.keys()):
            del st.session_state[key]
        st.experimental_rerun()

if __name__ == "__main__":
    main()
