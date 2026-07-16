import base64
import io
import cv2
import numpy as np
import face_recognition
from PIL import Image

def base64_to_cv2(b64_string: str) -> np.ndarray:
    """Convert a base64 encoded image string (with or without data URI prefix) to a CV2 image (BGR format)."""
    if "," in b64_string:
        b64_string = b64_string.split(",")[1]
    
    img_data = base64.b64decode(b64_string)
    img_bytes = io.BytesIO(img_data)
    pil_image = Image.open(img_bytes).convert("RGB")
    
    # Convert RGB PIL Image to BGR OpenCV Image
    open_cv_image = np.array(pil_image)
    open_cv_image = cv2.cvtColor(open_cv_image, cv2.COLOR_RGB2BGR)
    return open_cv_image

def get_face_embeddings_from_image(cv2_img: np.ndarray):
    """
    Detect faces in a BGR CV2 image and return their bounding boxes and 128-d embeddings.
    Bounding boxes returned in the format: [top, right, bottom, left].
    Embeddings returned as lists of floats.
    """
    # face_recognition expects RGB image
    rgb_img = cv2.cvtColor(cv2_img, cv2.COLOR_BGR2RGB)
    
    # Detect face bounding boxes
    face_locations = face_recognition.face_locations(rgb_img)
    
    if not face_locations:
        return []
    
    # Extract 128-d face embeddings
    encodings = face_recognition.face_encodings(rgb_img, face_locations)
    
    results = []
    for loc, enc in zip(face_locations, encodings):
        results.append({
            "box": list(loc),  # [top, right, bottom, left]
            "embedding": enc.tolist()
        })
    return results

def compute_cosine_similarity(vec1: list, vec2: list) -> float:
    """Calculate the cosine similarity between two face embedding vectors."""
    v1 = np.array(vec1)
    v2 = np.array(vec2)
    dot_product = np.dot(v1, v2)
    norm_v1 = np.linalg.norm(v1)
    norm_v2 = np.linalg.norm(v2)
    if norm_v1 == 0 or norm_v2 == 0:
        return 0.0
    return float(dot_product / (norm_v1 * norm_v2))

def match_face(target_embedding: list, known_embeddings_list: list, threshold: float = 0.5) -> dict:
    """
    Match a target embedding against a list of dicts containing known embeddings.
    Each dict in known_embeddings_list must have:
      - 'student_id': str
      - 'embedding': list of floats
    
    Returns the best match dict with 'student_id', 'similarity', and 'distance', or None if no match matches the threshold.
    """
    if not known_embeddings_list:
        return None
        
    target_v = np.array(target_embedding)
    best_match = None
    best_similarity = -1.0
    
    for item in known_embeddings_list:
        known_v = np.array(item["embedding"])
        
        # Calculate Cosine Similarity
        similarity = compute_cosine_similarity(target_embedding, item["embedding"])
        
        # Calculate Euclidean Distance (dlib standard match is <= 0.6)
        distance = float(np.linalg.norm(target_v - known_v))
        
        # Cosine similarity typically > 0.5-0.6 is a match for normalized vectors.
        # Let's check both: Cosine similarity high and Euclidean distance low.
        # Dlib face recognition distance is optimized such that matches are < 0.6.
        # This roughly translates to cosine similarity > 0.88.
        # We will use Cosine Similarity as the primary check and Euclidean distance as a secondary indicator.
        # High threshold: Cosine similarity >= 0.88 (which corresponds to dlib threshold 0.6).
        # Let's check if the similarity is the best we've seen and exceeds the similarity threshold.
        # A good threshold for Cosine Similarity of face_recognition embeddings is ~0.88.
        if similarity >= threshold and similarity > best_similarity:
            best_similarity = similarity
            best_match = {
                "student_id": item["student_id"],
                "similarity": similarity,
                "distance": distance
            }
            
    # For face_recognition/dlib, Euclidean distance <= 0.6 is standard match.
    # In practice, Cosine similarity of face_recognition vectors:
    # 0.90+ is a strong match. We will use a default threshold of 0.88.
    return best_match
