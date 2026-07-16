import os
import re
from google import genai
from google.genai import types
from openai import OpenAI
from sqlalchemy import text
from database.connection import engine

# Schema definition to feed into the LLM prompt
DB_SCHEMA = """
Table 1: students
- id: VARCHAR (Primary Key, e.g. 'STU001') - Unique student identification
- name: VARCHAR - Full name of the student
- email: VARCHAR - Email address
- department: VARCHAR - Department name (e.g. 'Computer Science', 'Electrical Engineering')
- created_at: TIMESTAMP - Registration time

Table 2: attendance_logs
- id: INTEGER (Primary Key)
- student_id: VARCHAR (Foreign Key referencing students.id) - The student who checked in
- timestamp: TIMESTAMP - Date and time of check-in
- status: VARCHAR - Attendance status, strictly one of: 'Present', 'Late', 'Absent'
- method: VARCHAR - Check-in method, e.g. 'Face Recognition' or 'Manual'

Table 3: face_embeddings (Usually not needed for analytics, contains vectors)
- id: INTEGER (Primary Key)
- student_id: VARCHAR (Foreign Key referencing students.id)
- embedding: JSON - 128-dimensional float vector
- label: VARCHAR - Image position (straight/left/right)
- created_at: TIMESTAMP
"""

def execute_read_query(sql_query: str) -> list:
    """Executes a SQL query against the database and returns results as list of dicts. Only runs SELECT queries."""
    clean_query = sql_query.strip()
    
    # Simple safety guard: only allow SELECT queries
    if not clean_query.lower().startswith("select"):
        raise ValueError("Only SELECT queries are allowed for security reasons.")
        
    with engine.connect() as connection:
        result = connection.execute(text(clean_query))
        # Convert row objects to list of dicts
        keys = result.keys()
        rows = [dict(zip(keys, row)) for row in result.fetchall()]
        return rows

def clean_sql_response(llm_output: str) -> str:
    """Extracts raw SQL from LLM response, stripping markdown code block backticks if present."""
    # Look for sql code blocks ```sql ... ```
    match = re.search(r"```sql\s*(.*?)\s*```", llm_output, re.DOTALL | re.IGNORECASE)
    if match:
        return match.group(1).strip()
    
    # Look for generic code blocks ``` ... ```
    match = re.search(r"```\s*(.*?)\s*```", llm_output, re.DOTALL)
    if match:
        return match.group(1).strip()
        
    # Otherwise return cleaned output
    return llm_output.strip().replace(";", "")

def get_llm_client():
    """Initializes LLM client. Prefers Gemini if API key is set, otherwise checks OpenAI, otherwise returns None."""
    gemini_key = os.getenv("GEMINI_API_KEY")
    if gemini_key:
        client = genai.Client(api_key=gemini_key)
        return client, "gemini"
        
    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        return OpenAI(api_key=openai_key), "openai"
        
    return None, "none"

def generate_sql(question: str) -> str:
    """Translate natural language query into SQL."""
    client, provider = get_llm_client()
    
    system_prompt = f"""
You are an expert SQL Generator. Translate the user's natural language question about student attendance into a single, valid, read-only SQL query (PostgreSQL/SQLite compatible).
Use standard SQL syntax. Do not perform any modifications (INSERT, UPDATE, DELETE).
Return ONLY the SQL code. Do not write explanations. Do not include markdown wrappers unless they are standard markdown code blocks.

Database Schema:
{DB_SCHEMA}

Important formatting rules:
1. Standard SQL SELECT query.
2. Return ONLY the SQL query, nothing else.
3. If search filters are requested, use ILIKE (or LIKE if sqlite) for case-insensitive matches.
4. Output should compile and execute cleanly against the schema.
"""

    user_prompt = f"Question: {question}\nSQL Query:"

    if provider == "gemini":
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=0.0
            )
        )
        return clean_sql_response(response.text)

    elif provider == "openai":
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.0
        )
        return clean_sql_response(response.choices[0].message.content)
        
    else:
        # Fallback query parser (simple keyword matching) for cases where no LLM is running
        # This acts as an intelligent fallback so the system is testable immediately!
        q = question.lower()
        if "all students" in q or "list students" in q:
            return "SELECT id, name, email, department FROM students;"
        elif "absent" in q:
            return "SELECT s.id, s.name, s.department, l.timestamp, l.status FROM attendance_logs l JOIN students s ON l.student_id = s.id WHERE l.status = 'Absent' ORDER BY l.timestamp DESC;"
        elif "present" in q:
            return "SELECT s.id, s.name, s.department, l.timestamp, l.status FROM attendance_logs l JOIN students s ON l.student_id = s.id WHERE l.status = 'Present' ORDER BY l.timestamp DESC;"
        elif "total" in q or "how many students" in q:
            return "SELECT COUNT(*) as total_students FROM students;"
        else:
            # Return a simple generic select to prevent failure
            return "SELECT s.id, s.name, l.timestamp, l.status FROM attendance_logs l JOIN students s ON l.student_id = s.id ORDER BY l.timestamp DESC LIMIT 10;"

def answer_question(question: str, sql_query: str, query_results: list) -> str:
    """Generate a friendly, natural language answer combining the original question and SQL execution results."""
    client, provider = get_llm_client()
    
    results_str = str(query_results)[:4000] # Cap output length for prompt safety
    
    system_prompt = """
You are a friendly AI Attendance Analytics Assistant.
Your task is to take the user's natural language question, the SQL query that was executed, and the raw SQL query results, and write a human-readable, friendly, conversational summary of the results.
Be precise and reference the exact numbers and names returned by the query.
If no results were found, politely state that no matching logs or students were found for their query.
Do not mention SQL syntax details or database table names in your conversational response unless specifically asked.
"""

    user_prompt = f"""
User Question: {question}
Executed SQL Query: {sql_query}
Query Results: {results_str}

Conversational Answer:
"""

    if provider == "gemini":
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=0.4
            )
        )
        return response.text.strip()

    elif provider == "openai":
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.5
        )
        return response.choices[0].message.content.strip()
        
    else:
        # Fallback response generator if no LLM is configured
        count = len(query_results)
        if count == 0:
            return "I couldn't find any records matching your request."
        
        # Simple automatic parsing of results for UI display
        summary_lines = []
        for r in query_results[:5]:
            summary_lines.append(f"- " + ", ".join([f"{k}: {v}" for k, v in r.items()]))
            
        more = f"\n...and {count - 5} more records." if count > 5 else ""
        
        return f"Hello! (LLM connection not found, showing system summary)\nI found {count} matching records in the database. Here is a summary of the top results:\n" + "\n".join(summary_lines) + more
