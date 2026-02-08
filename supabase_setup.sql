-- 1. Create the table
create table chat_history (
  id bigserial primary key,
  user_id uuid references auth.users not null, -- Links to the logged-in user
  role text not null, -- 'user' or 'bot'
  content text not null,
  created_at timestamptz default now()
);

-- 2. ENABLE SECURITY (Crucial Step)
alter table chat_history enable row level security;

-- 3. Create Policy: "Users can ONLY see their own chats"
create policy "Users can see own chats"
on chat_history for select
using ( auth.uid() = user_id );

-- 4. Create Policy: "Users can ONLY insert their own chats"
create policy "Users can insert own chats"
on chat_history for insert
with check ( auth.uid() = user_id );
