-- Supabase Migration Schema for SplitWise Clone
-- Copy and run this in your Supabase SQL Editor.

-- Enable UUID extension if not enabled
create extension if not exists "uuid-ossp";

-----------------------------------------
-- 1. PROFILES TABLE
-- Synced automatically with Auth Users
-----------------------------------------
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null unique,
  display_name text,
  avatar_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS for Profiles
alter table public.profiles enable row level security;

-- Policies for Profiles
create policy "Allow public read access to profiles"
  on public.profiles for select
  using (true); -- Necessary so users can find friends by email

create policy "Allow users to update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Allow users to insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);


-----------------------------------------
-- 2. GROUPS TABLE
-----------------------------------------
create table public.groups (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS for Groups
alter table public.groups enable row level security;


-----------------------------------------
-- 3. GROUP MEMBERS TABLE
-----------------------------------------
create table public.group_members (
  id uuid default uuid_generate_v4() primary key,
  group_id uuid references public.groups(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade, -- Nullable for pending invites
  email text not null, -- Store email so we can match it when they sign up
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(group_id, email)
);

-- Enable RLS for Group Members
alter table public.group_members enable row level security;


-----------------------------------------
-- 4. FRIENDSHIPS TABLE
-----------------------------------------
create table public.friendships (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  friend_id uuid references public.profiles(id) on delete cascade, -- Nullable if they haven't registered yet
  friend_email text not null,
  status text check (status in ('pending', 'accepted')) default 'accepted' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, friend_email)
);

-- Enable RLS for Friendships
alter table public.friendships enable row level security;


-----------------------------------------
-- 5. EXPENSES TABLE
-----------------------------------------
create table public.expenses (
  id uuid default uuid_generate_v4() primary key,
  group_id uuid references public.groups(id) on delete cascade, -- Nullable for individual expense
  paid_by uuid references public.profiles(id) on delete cascade not null,
  description text not null,
  amount numeric(12, 2) not null check (amount > 0),
  date date default current_date not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS for Expenses
alter table public.expenses enable row level security;


-----------------------------------------
-- 6. EXPENSE SPLITS TABLE
-----------------------------------------
create table public.expense_splits (
  id uuid default uuid_generate_v4() primary key,
  expense_id uuid references public.expenses(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  amount numeric(12, 2) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(expense_id, user_id)
);

-- Enable RLS for Expense Splits
alter table public.expense_splits enable row level security;


-----------------------------------------
-- 7. SETTLEMENTS TABLE
-----------------------------------------
create table public.settlements (
  id uuid default uuid_generate_v4() primary key,
  group_id uuid references public.groups(id) on delete cascade, -- Nullable for direct settlement
  payer_id uuid references public.profiles(id) on delete cascade not null,
  payee_id uuid references public.profiles(id) on delete cascade not null,
  amount numeric(12, 2) not null check (amount > 0),
  date date default current_date not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS for Settlements
alter table public.settlements enable row level security;


-----------------------------------------------------------
-- ROW LEVEL SECURITY POLICIES DEFINITIONS
-----------------------------------------------------------

-- Helper function to check if a user is a member of a group
create or replace function public.is_group_member(group_id uuid, user_id uuid)
returns boolean security definer as $$
begin
  return exists (
    select 1 from public.group_members
    where group_members.group_id = $1 and group_members.user_id = $2
  );
end;
$$ language plpgsql;

-- Helper function to check if a user is a friend of another user
create or replace function public.are_friends(user_a uuid, user_b uuid)
returns boolean security definer as $$
begin
  return exists (
    select 1 from public.friendships
    where (friendships.user_id = $1 and friendships.friend_id = $2)
       or (friendships.user_id = $2 and friendships.friend_id = $1)
  );
end;
$$ language plpgsql;

-- Policies for Groups
create policy "Users can see groups they belong to"
  on public.groups for select
  using (
    auth.uid() = created_by or
    public.is_group_member(id, auth.uid())
  );

create policy "Users can create groups"
  on public.groups for insert
  with check (auth.uid() = created_by);

create policy "Users can update groups they belong to"
  on public.groups for update
  using (
    auth.uid() = created_by or
    public.is_group_member(id, auth.uid())
  );

-- Policies for Group Members
create policy "Users can see members of their groups"
  on public.group_members for select
  using (
    public.is_group_member(group_id, auth.uid()) or
    exists (select 1 from public.groups where id = group_id and created_by = auth.uid())
  );

create policy "Users can add members to their groups"
  on public.group_members for insert
  with check (
    public.is_group_member(group_id, auth.uid()) or
    exists (select 1 from public.groups where id = group_id and created_by = auth.uid())
  );

create policy "Users can delete members from their groups"
  on public.group_members for delete
  using (
    public.is_group_member(group_id, auth.uid()) or
    exists (select 1 from public.groups where id = group_id and created_by = auth.uid())
  );

-- Policies for Friendships
create policy "Users can view their own friendships"
  on public.friendships for select
  using (auth.uid() = user_id or auth.uid() = friend_id);

create policy "Users can create friendships"
  on public.friendships for insert
  with check (auth.uid() = user_id);

create policy "Users can delete or update their friendships"
  on public.friendships for all
  using (auth.uid() = user_id or auth.uid() = friend_id);

-- Policies for Expenses
create policy "Users can see expenses in their groups or direct ones"
  on public.expenses for select
  using (
    (group_id is not null and public.is_group_member(group_id, auth.uid())) or
    (group_id is null and (
      paid_by = auth.uid() or
      exists (select 1 from public.expense_splits where expense_id = id and user_id = auth.uid())
    ))
  );

create policy "Users can insert expenses they paid for or created"
  on public.expenses for insert
  with check (
    auth.uid() = created_by and (
      (group_id is not null and public.is_group_member(group_id, auth.uid())) or
      (group_id is null)
    )
  );

create policy "Users can update expenses they created or paid"
  on public.expenses for update
  using (auth.uid() = created_by or auth.uid() = paid_by);

create policy "Users can delete expenses they created or paid"
  on public.expenses for delete
  using (auth.uid() = created_by or auth.uid() = paid_by);

-- Policies for Expense Splits
create policy "Users can view splits they are involved in or in their groups"
  on public.expense_splits for select
  using (
    user_id = auth.uid() or
    exists (
      select 1 from public.expenses
      where id = expense_id and (
        paid_by = auth.uid() or
        (group_id is not null and public.is_group_member(group_id, auth.uid()))
      )
    )
  );

create policy "Users can insert splits for their expenses"
  on public.expense_splits for insert
  with check (
    exists (
      select 1 from public.expenses
      where id = expense_id and created_by = auth.uid()
    )
  );

create policy "Users can update splits for their expenses"
  on public.expense_splits for update
  using (
    exists (
      select 1 from public.expenses
      where id = expense_id and (created_by = auth.uid() or paid_by = auth.uid())
    )
  );

create policy "Users can delete splits for their expenses"
  on public.expense_splits for delete
  using (
    exists (
      select 1 from public.expenses
      where id = expense_id and (created_by = auth.uid() or paid_by = auth.uid())
    )
  );

-- Policies for Settlements
create policy "Users can view settlements they are involved in"
  on public.settlements for select
  using (
    payer_id = auth.uid() or
    payee_id = auth.uid() or
    (group_id is not null and public.is_group_member(group_id, auth.uid()))
  );

create policy "Users can create settlements they are involved in"
  on public.settlements for insert
  with check (
    (payer_id = auth.uid() or payee_id = auth.uid()) and (
      (group_id is not null and public.is_group_member(group_id, auth.uid())) or
      (group_id is null)
    )
  );


-----------------------------------------------------------
-- 8. AUTOMATIC PROFILE CREATION ON USER SIGNUP
-----------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger as $$
declare
  default_display text;
begin
  -- Use email username as default display name
  default_display := split_part(new.email, '@', 1);
  
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    default_display,
    'https://api.dicebear.com/7.x/initials/svg?seed=' || default_display
  );

  return new;
end;
$$ language plpgsql security definer;

-- Trigger to create profile when auth.users is populated
-- First drop if exists to avoid migration crash
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-----------------------------------------------------------
-- 9. PENDING INVITATIONS AND FRIENDSHIPS SYNC
-----------------------------------------------------------
create or replace function public.handle_new_profile()
returns trigger as $$
begin
  -- Link any pending friendships that were created for this email before signup
  update public.friendships
  set friend_id = new.id
  where friend_email = new.email;

  -- Link any pending group memberships that were created for this email before signup
  update public.group_members
  set user_id = new.id
  where email = new.email;

  return new;
end;
$$ language plpgsql security definer;

-- Trigger to link relations when a profile row is created
drop trigger if exists on_profile_created on public.profiles;
create trigger on_profile_created
  after insert on public.profiles
  for each row execute procedure public.handle_new_profile();
