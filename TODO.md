# Medical RAG App TODO

## Steps to Complete
- [ ] Navigate to the medical-rag-app directory
- [ ] Run docker-compose up --build to build and start all services (ollama, backend, frontend)
- [ ] Verify that all containers are running successfully
- [ ] Check service accessibility (frontend on port 3000, backend on 8000, ollama on 11434)
- [ ] Handle any potential issues like missing Supabase keys or GPU setup for Ollama

## Notes
- Docker files have been deleted.
- App migrated to cloud with Vercel backend and Supabase vector store.
- Requirements updated for cloud libraries.
- Backend rewritten for Vercel deployment.
- Vercel.json created for API routing.
- Frontend updated to use /api endpoint.
- Push to GitHub and deploy on Vercel with environment variables.
