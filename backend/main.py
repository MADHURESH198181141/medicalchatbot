import os
import shutil
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Cloud Libraries
from langchain_community.llms import ChatGroq
from langchain_community.embeddings import FastEmbedEmbeddings
from langchain_community.vectorstores import SupabaseVectorStore
from supabase import create_client
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import PyPDFLoader

app = FastAPI()

# 1. ALLOW VERCEL FRONTEND
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 2. GET KEYS (Vercel injects these)
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY")
HUGGINGFACE_API_KEY = os.environ.get("HUGGINGFACE_API_KEY")

# 3. SETUP CLOUD BRAIN
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

# Use Groq (Free Llama 3 in Cloud)
llm = ChatGroq(
    temperature=0,
    model_name="llama3-8b-8192",
    api_key=GROQ_API_KEY
)

embeddings = HuggingFaceInferenceAPIEmbeddings(
    api_key=HUGGINGFACE_API_KEY,
    model_name="sentence-transformers/all-MiniLM-L6-v2"
)

# Connect to Supabase Table
vector_store = SupabaseVectorStore(
    client=supabase,
    embedding=embeddings,
    table_name="medical_embeddings",
    query_name="match_medical_docs"
)

# --- ROUTES ---

class ChatRequest(BaseModel):
    question: str
    profile: str = ""
    language: str = "English"

@app.get("/")
def home():
    return {"status": "Online", "mode": "Cloud Vercel"}

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    # 1. Search Database
    results = vector_store.similarity_search(request.question, k=3)
    context_text = "\n\n".join([doc.page_content for doc in results])
    sources = list(set([doc.metadata.get("source", "Unknown") for doc in results]))

    if not context_text:
        return {"response": "I cannot find that info in the database.", "sources": []}

    # 2. Ask Groq
    prompt = f"""
    Role: Medical Assistant. Language: {request.language}.
    Patient Profile: {request.profile}

    Context from Books:
    {context_text}

    Question: {request.question}
    """

    response = llm.invoke(prompt)

    return {
        "response": response.content,
        "sources": sources
    }

@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    # Vercel only allows writing to /tmp
    temp_filename = f"/tmp/{file.filename}"

    try:
        with open(temp_filename, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        loader = PyPDFLoader(temp_filename)
        pages = loader.load()

        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
        chunks = text_splitter.split_documents(pages)

        # Tag chunks with source name
        for chunk in chunks:
            chunk.metadata["source"] = file.filename

        # Upload to Supabase Cloud
        vector_store.add_documents(chunks)

        return {"status": "success", "chunks": len(chunks)}
    except Exception as e:
        return {"error": str(e)}
