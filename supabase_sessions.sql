-- 1. Create the Sessions Table
create table chat_sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  title text,
  created_at timestamptz default now()
);

-- 2. Modify Chat History to link to Sessions
-- We add 'session_id' and make it refer to the new table. 
-- 'on delete cascade' means if you delete the session, all its messages are deleted automatically.
alter table chat_history 
add column session_id uuid references chat_sessions(id) on delete cascade;

-- 3. Enable RLS for Sessions
alter table chat_sessions enable row level security;

-- 4. Policies for Sessions
create policy "Users can see own sessions"
on chat_sessions for select
using ( auth.uid() = user_id );

create policy "Users can insert own sessions"
on chat_sessions for insert
with check ( auth.uid() = user_id );

create policy "Users can delete own sessions"
on chat_sessions for delete
using ( auth.uid() = user_id );

-- 5. Update Chat History policies to cover the new column if needed (optional, existing ones usually cover it by user_id)
-- But ensuring we can query by session_id is good.
