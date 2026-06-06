import { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';
import {
  LayoutDashboard,
  Users,
  User,
  History,
  Settings,
  Plus,
  ArrowLeft,
  LogOut,
  Trash2,
  Calendar,
  DollarSign,
  ChevronRight,
  CheckCircle,
  Info,
  Smartphone,
  FileText,
  Coffee,
  Home,
  Car,
  Tv,
  Zap,
  RefreshCw,
  UserPlus,
  Send,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Edit2,
  UserCheck
} from 'lucide-react';

// Category map with icons
const CATEGORIES = {
  food: { label: 'Food & Dining', icon: Coffee, color: '#ff9f43' },
  rent: { label: 'Rent & Living', icon: Home, color: '#54a0ff' },
  travel: { label: 'Travel & Transport', icon: Car, color: '#1dd1a1' },
  utilities: { label: 'Bills & Utilities', icon: Zap, color: '#feca57' },
  entertainment: { label: 'Entertainment', icon: Tv, color: '#ff6b6b' },
  other: { label: 'Other', icon: FileText, color: '#a5b1c2' }
};

function App() {
  // Auth & Session State
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authError, setAuthError] = useState('');

  // Core Data State
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState(null);
  const [groups, setGroups] = useState([]);
  const [groupMembers, setGroupMembers] = useState([]);
  const [friendships, setFriendships] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [expenseSplits, setExpenseSplits] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [profilesMap, setProfilesMap] = useState({});

  // Navigation State
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard', 'groups', 'friends', 'activity', 'settings'
  const [activeGroup, setActiveGroup] = useState(null);
  const [activeFriend, setActiveFriend] = useState(null);
  const [headerDropdown, setHeaderDropdown] = useState(false);

  // Modals & Forms State
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [showSettleUp, setShowSettleUp] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [showInviteMember, setShowInviteMember] = useState(false);
  const [showEditName, setShowEditName] = useState(false);

  // Add Expense Form
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expGroupId, setExpGroupId] = useState('');
  const [expPaidBy, setExpPaidBy] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().split('T')[0]);
  const [expCategory, setExpCategory] = useState('other');
  const [expParticipants, setExpParticipants] = useState([]); // Array of userIds/emails included in split

  // Settle Up Form
  const [settlePayer, setSettlePayer] = useState('');
  const [settlePayee, setSettlePayee] = useState('');
  const [settleAmount, setSettleAmount] = useState('');
  const [settleGroupId, setSettleGroupId] = useState('');

  // Create Group Form
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');

  // Add Friend / Invite Member Forms
  const [friendEmailInput, setFriendEmailInput] = useState('');
  const [memberEmailInput, setMemberEmailInput] = useState('');

  // Edit Name Form
  const [newNameInput, setNewNameInput] = useState('');

  // UI Toast state
  const [toast, setToast] = useState(null); // { message, type: 'success' | 'error' }

  // PWA Install State
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);

  // Show Toast helper
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Monitor Auth Session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        setAuthError('');
      } else {
        // Clear all states on signout
        setProfile(null);
        setGroups([]);
        setFriendships([]);
        setExpenses([]);
        setExpenseSplits([]);
        setSettlements([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Monitor PWA installation prompt
  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    };
    window.addEventListener('beforeinstallprompt', handler);

    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
      setShowInstallBtn(false);
    }

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Handle PWA installation
  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      console.log('User accepted PWA installation');
      setShowInstallBtn(false);
    }
    setDeferredPrompt(null);
  };

  // Fetch all DB data
  const fetchData = async () => {
    if (!session?.user) return;
    setLoading(true);
    try {
      const currentUserId = session.user.id;

      // 1. Fetch current profile
      let { data: profileData, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUserId)
        .maybeSingle();
      
      if (profileErr) throw profileErr;

      if (!profileData) {
        // Create user profile on-the-fly if it's missing (e.g. manually created in Auth dashboard)
        const defaultDisplay = session.user.email.split('@')[0];
        const { data: newProfile, error: createErr } = await supabase
          .from('profiles')
          .insert({
            id: currentUserId,
            email: session.user.email,
            display_name: defaultDisplay,
            avatar_url: `https://api.dicebear.com/7.x/initials/svg?seed=${defaultDisplay}`
          })
          .select()
          .single();

        if (createErr) throw createErr;
        profileData = newProfile;
      }
      
      setProfile(profileData);
      setNewNameInput(profileData.display_name || '');

      // 2. Fetch groups
      const { data: groupsData, error: groupsErr } = await supabase
        .from('groups')
        .select('*');
      if (groupsErr) throw groupsErr;
      setGroups(groupsData);

      // 3. Fetch group members
      const { data: membersData, error: membersErr } = await supabase
        .from('group_members')
        .select('*');
      if (membersErr) throw membersErr;
      setGroupMembers(membersData);

      // 4. Fetch friendships
      const { data: friendshipsData, error: friendshipsErr } = await supabase
        .from('friendships')
        .select('*');
      if (friendshipsErr) throw friendshipsErr;
      setFriendships(friendshipsData);

      // 5. Fetch expenses
      const { data: expensesData, error: expensesErr } = await supabase
        .from('expenses')
        .select('*')
        .order('date', { ascending: false });
      if (expensesErr) throw expensesErr;
      setExpenses(expensesData);

      // 6. Fetch splits
      const { data: splitsData, error: splitsErr } = await supabase
        .from('expense_splits')
        .select('*');
      if (splitsErr) throw splitsErr;
      setExpenseSplits(splitsData);

      // 7. Fetch settlements
      const { data: settlementsData, error: settlementsErr } = await supabase
        .from('settlements')
        .select('*')
        .order('date', { ascending: false });
      if (settlementsErr) throw settlementsErr;
      setSettlements(settlementsData);

      // 8. Fetch all involved profiles
      const idsToFetch = new Set();
      idsToFetch.add(currentUserId);
      groupsData.forEach(g => { if (g.created_by) idsToFetch.add(g.created_by); });
      membersData.forEach(m => { if (m.user_id) idsToFetch.add(m.user_id); });
      friendshipsData.forEach(f => {
        idsToFetch.add(f.user_id);
        if (f.friend_id) idsToFetch.add(f.friend_id);
      });
      expensesData.forEach(e => {
        idsToFetch.add(e.paid_by);
        if (e.created_by) idsToFetch.add(e.created_by);
      });
      splitsData.forEach(s => idsToFetch.add(s.user_id));
      settlementsData.forEach(s => {
        idsToFetch.add(s.payer_id);
        idsToFetch.add(s.payee_id);
      });

      const uniqueIds = Array.from(idsToFetch);
      if (uniqueIds.length > 0) {
        const { data: profilesData, error: profilesErr } = await supabase
          .from('profiles')
          .select('*')
          .in('id', uniqueIds);
        if (profilesErr) throw profilesErr;
        
        const map = {};
        profilesData.forEach(p => {
          map[p.id] = p;
        });
        setProfilesMap(map);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
      showToast('Error loading data: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Run Fetch on session load
  useEffect(() => {
    if (session) {
      fetchData();
    }
  }, [session]);

  // Auth Operations
  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password
        });
        if (error) throw error;
        showToast('Signup successful! Welcome to SplitExp.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        if (error) throw error;
        showToast('Signed in successfully.');
      }
    } catch (err) {
      setAuthError(err.message);
      showToast(err.message, 'error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setHeaderDropdown(false);
    showToast('Signed out.');
  };

  const handleUpdateProfileName = async (e) => {
    e.preventDefault();
    if (!newNameInput.trim()) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ display_name: newNameInput.trim() })
        .eq('id', session.user.id);
      
      if (error) throw error;
      showToast('Profile name updated!');
      setShowEditName(false);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Group Operations
  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setLoading(true);
    try {
      const currentUserId = session.user.id;
      // 1. Insert Group
      const { data: gData, error: gErr } = await supabase
        .from('groups')
        .insert({
          name: groupName.trim(),
          description: groupDesc.trim(),
          created_by: currentUserId
        })
        .select()
        .single();
      
      if (gErr) throw gErr;

      // 2. Insert creator as member
      const { error: mErr } = await supabase
        .from('group_members')
        .insert({
          group_id: gData.id,
          user_id: currentUserId,
          email: session.user.email
        });

      if (mErr) throw mErr;

      showToast(`Group "${gData.name}" created!`);
      setShowCreateGroup(false);
      setGroupName('');
      setGroupDesc('');
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleInviteMember = async (e) => {
    e.preventDefault();
    if (!memberEmailInput.trim() || !activeGroup) return;
    setLoading(true);
    try {
      const emailToInvite = memberEmailInput.trim().toLowerCase();
      
      // Check if user is already a member
      const alreadyMember = groupMembers.some(
        m => m.group_id === activeGroup.id && m.email.toLowerCase() === emailToInvite
      );
      if (alreadyMember) {
        showToast('User is already a member of this group.', 'error');
        setLoading(false);
        return;
      }

      // Check if profile exists in db
      const { data: prof, error: pErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', emailToInvite)
        .maybeSingle();

      const { error: insErr } = await supabase
        .from('group_members')
        .insert({
          group_id: activeGroup.id,
          user_id: prof ? prof.id : null,
          email: emailToInvite
        });

      if (insErr) throw insErr;

      showToast(`Member invited!`);
      setShowInviteMember(false);
      setMemberEmailInput('');
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGroup = async (groupId) => {
    if (!confirm('Are you sure you want to delete this group? All expenses inside will be removed.')) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId);

      if (error) throw error;
      showToast('Group deleted.');
      setActiveGroup(null);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Friend Operations
  const handleAddFriend = async (e) => {
    e.preventDefault();
    if (!friendEmailInput.trim()) return;
    setLoading(true);
    try {
      const emailToAdd = friendEmailInput.trim().toLowerCase();
      const currentUserId = session.user.id;

      if (emailToAdd === session.user.email.toLowerCase()) {
        showToast("You can't add yourself as a friend.", 'error');
        setLoading(false);
        return;
      }

      // Check if friendship already exists
      const alreadyFriend = friendships.some(
        f => f.friend_email.toLowerCase() === emailToAdd && f.user_id === currentUserId
      );
      if (alreadyFriend) {
        showToast('You are already friends.', 'error');
        setLoading(false);
        return;
      }

      // Find profile
      const { data: prof, error: pErr } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', emailToAdd)
        .maybeSingle();

      const { error: insErr } = await supabase
        .from('friendships')
        .insert({
          user_id: currentUserId,
          friend_id: prof ? prof.id : null,
          friend_email: emailToAdd,
          status: 'accepted'
        });

      if (insErr) throw insErr;

      showToast('Friend added!');
      setShowAddFriend(false);
      setFriendEmailInput('');
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFriend = async (friendshipId) => {
    if (!confirm('Are you sure you want to remove this friend?')) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipId);

      if (error) throw error;
      showToast('Friend removed.');
      setActiveFriend(null);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Expense split calculations & toggles
  const handleParticipantToggle = (id) => {
    if (expParticipants.includes(id)) {
      if (expParticipants.length > 1) {
        setExpParticipants(expParticipants.filter(p => p !== id));
      } else {
        showToast('At least one participant is required.', 'error');
      }
    } else {
      setExpParticipants([...expParticipants, id]);
    }
  };

  // Pre-fill fields when adding expense
  const openAddExpenseModal = (groupId = '', friendId = '') => {
    setExpDesc('');
    setExpAmount('');
    setExpDate(new Date().toISOString().split('T')[0]);
    setExpCategory('other');
    setExpPaidBy(session.user.id);

    if (groupId) {
      setExpGroupId(groupId);
      // Auto-include all group members
      const members = groupMembers
        .filter(m => m.group_id === groupId)
        .map(m => m.user_id || m.email); // Use ID if registered, email if pending
      setExpParticipants(members);
    } else if (friendId) {
      setExpGroupId('');
      // Find friend email/id
      const f = friendships.find(fr => fr.id === friendId);
      const target = f.friend_id || f.friend_email;
      setExpParticipants([session.user.id, target]);
    } else {
      setExpGroupId('');
      setExpParticipants([session.user.id]);
    }
    setShowAddExpense(true);
  };

  // Handle group change in add expense modal
  const handleExpenseGroupChange = (gId) => {
    setExpGroupId(gId);
    if (gId) {
      const members = groupMembers
        .filter(m => m.group_id === gId)
        .map(m => m.user_id || m.email);
      setExpParticipants(members);
    } else {
      setExpParticipants([session.user.id]);
    }
  };

  // Submit Expense
  const handleAddExpenseSubmit = async (e) => {
    e.preventDefault();
    const amountNum = parseFloat(expAmount);
    if (!expDesc.trim() || isNaN(amountNum) || amountNum <= 0 || expParticipants.length === 0) {
      showToast('Invalid description, amount or participants.', 'error');
      return;
    }
    setLoading(true);
    try {
      const currentUserId = session.user.id;
      
      // 1. Create Expense
      const { data: expData, error: expErr } = await supabase
        .from('expenses')
        .insert({
          group_id: expGroupId || null,
          paid_by: expPaidBy,
          description: expDesc.trim(),
          amount: amountNum,
          date: expDate,
          created_by: currentUserId
        })
        .select()
        .single();

      if (expErr) throw expErr;

      // 2. Create splits (equally)
      const splitVal = parseFloat((amountNum / expParticipants.length).toFixed(2));
      const splitsPayload = [];
      
      // To handle rounding differences (e.g. 10.00 / 3 = 3.33 + 3.33 + 3.34)
      let calculatedSum = 0;
      
      for (let i = 0; i < expParticipants.length; i++) {
        const participant = expParticipants[i];
        let pAmount = splitVal;
        
        if (i === expParticipants.length - 1) {
          // Adjust last item to ensure total splits = total amount exactly
          pAmount = parseFloat((amountNum - calculatedSum).toFixed(2));
        } else {
          calculatedSum += splitVal;
        }

        // If the participant is not yet signed up (we only have email), we must insert their split by email,
        // but our schema currently expects user_id uuid references profiles(id).
        // For simplicity in this clone, we link friendship/group members to user_id.
        // If a split is for a pending member, we can find their uuid or create them.
        // If they have no UUID (still pending), we skip storing it in database or we assign it to the creator temporarily?
        // Let's resolve their ID:
        let resolvedUserId = null;
        if (typeof participant === 'string' && participant.includes('@')) {
          // It's a pending email. Let's see if they signed up recently
          const foundMem = groupMembers.find(m => m.email === participant && m.user_id);
          const foundFriend = friendships.find(f => f.friend_email === participant && f.friend_id);
          resolvedUserId = foundMem?.user_id || foundFriend?.friend_id;
        } else {
          resolvedUserId = participant;
        }

        if (resolvedUserId) {
          splitsPayload.push({
            expense_id: expData.id,
            user_id: resolvedUserId,
            amount: pAmount
          });
        }
      }

      if (splitsPayload.length > 0) {
        const { error: sErr } = await supabase
          .from('expense_splits')
          .insert(splitsPayload);
        if (sErr) throw sErr;
      }

      showToast('Expense added successfully!');
      setShowAddExpense(false);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteExpense = async (expenseId) => {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expenseId);

      if (error) throw error;
      showToast('Expense deleted.');
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Settle Up Modal helpers
  const openSettleUpModal = (gId = '', fId = '') => {
    setSettleAmount('');
    setSettleGroupId(gId || '');
    
    if (fId) {
      const f = friendships.find(fr => fr.id === fId);
      const friendProfileId = f.friend_id;
      
      // Query balance with this friend
      const bal = networkBalances[friendProfileId]?.amount || 0;
      if (bal < 0) {
        // I owe them. Payer = Me, Payee = Friend
        setSettlePayer(session.user.id);
        setSettlePayee(friendProfileId);
        setSettleAmount(Math.abs(bal).toFixed(2));
      } else {
        // They owe me. Payer = Friend, Payee = Me
        setSettlePayer(friendProfileId);
        setSettlePayee(session.user.id);
        setSettleAmount(bal.toFixed(2));
      }
    } else {
      setSettlePayer(session.user.id);
      setSettlePayee('');
    }
    setShowSettleUp(true);
  };

  const handleSettleUpSubmit = async (e) => {
    e.preventDefault();
    const amountNum = parseFloat(settleAmount);
    if (!settlePayer || !settlePayee || isNaN(amountNum) || amountNum <= 0) {
      showToast('Please specify payer, payee, and a valid amount.', 'error');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase
        .from('settlements')
        .insert({
          group_id: settleGroupId || null,
          payer_id: settlePayer,
          payee_id: settlePayee,
          amount: amountNum,
          date: new Date().toISOString().split('T')[0]
        });

      if (error) throw error;
      showToast('Settlement recorded!');
      setShowSettleUp(false);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Balances Calculations Engine
  const networkBalances = useMemo(() => {
    if (!session?.user || !profile) return {};
    const myId = session.user.id;
    const balances = {};

    // Initialize list of friends in the balances list
    friendships.forEach(f => {
      if (f.friend_id) {
        const friendProf = profilesMap[f.friend_id];
        balances[f.friend_id] = {
          id: f.friend_id,
          email: f.friend_email,
          displayName: friendProf?.display_name || f.friend_email.split('@')[0],
          avatarUrl: friendProf?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${f.friend_email}`,
          amount: 0
        };
      }
    });

    // Initialize list of group members
    groupMembers.forEach(m => {
      if (m.user_id && m.user_id !== myId) {
        const memberProf = profilesMap[m.user_id];
        if (!balances[m.user_id]) {
          balances[m.user_id] = {
            id: m.user_id,
            email: m.email,
            displayName: memberProf?.display_name || m.email.split('@')[0],
            avatarUrl: memberProf?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${m.email}`,
            amount: 0
          };
        }
      }
    });

    // 1. Process splits
    // Expense list has paid_by, amount. Splits has expense_id, user_id, amount.
    expenseSplits.forEach(s => {
      const exp = expenses.find(e => e.id === s.expense_id);
      if (!exp) return;

      const payerId = exp.paid_by;
      const debtorId = s.user_id;

      if (payerId === myId && debtorId !== myId) {
        // I paid, debtor owes me
        if (!balances[debtorId]) {
          const prof = profilesMap[debtorId];
          balances[debtorId] = {
            id: debtorId,
            email: prof?.email || '',
            displayName: prof?.display_name || 'Involved User',
            avatarUrl: prof?.avatar_url || '',
            amount: 0
          };
        }
        balances[debtorId].amount += parseFloat(s.amount);
      } else if (debtorId === myId && payerId !== myId) {
        // Someone else paid, I owe them
        if (!balances[payerId]) {
          const prof = profilesMap[payerId];
          balances[payerId] = {
            id: payerId,
            email: prof?.email || '',
            displayName: prof?.display_name || 'Involved User',
            avatarUrl: prof?.avatar_url || '',
            amount: 0
          };
        }
        balances[payerId].amount -= parseFloat(s.amount);
      }
    });

    // 2. Process settlements
    settlements.forEach(set => {
      const payerId = set.payer_id;
      const payeeId = set.payee_id;
      const amt = parseFloat(set.amount);

      if (payerId === myId && payeeId !== myId) {
        // I paid payee, which reduces my debt or makes them owe me
        if (!balances[payeeId]) {
          const prof = profilesMap[payeeId];
          balances[payeeId] = {
            id: payeeId,
            email: prof?.email || '',
            displayName: prof?.display_name || 'Involved User',
            avatarUrl: prof?.avatar_url || '',
            amount: 0
          };
        }
        balances[payeeId].amount += amt;
      } else if (payeeId === myId && payerId !== myId) {
        // Payer paid me, which reduces their debt to me
        if (!balances[payerId]) {
          const prof = profilesMap[payerId];
          balances[payerId] = {
            id: payerId,
            email: prof?.email || '',
            displayName: prof?.display_name || 'Involved User',
            avatarUrl: prof?.avatar_url || '',
            amount: 0
          };
        }
        balances[payerId].amount -= amt;
      }
    });

    return balances;
  }, [session, profile, friendships, groupMembers, expenses, expenseSplits, settlements, profilesMap]);

  // Total summary balances
  const totals = useMemo(() => {
    let totalOwed = 0;
    let totalOwe = 0;

    Object.values(networkBalances).forEach(b => {
      if (b.amount > 0) {
        totalOwed += b.amount;
      } else if (b.amount < 0) {
        totalOwe += Math.abs(b.amount);
      }
    });

    return {
      owed: totalOwed,
      owe: totalOwe,
      net: totalOwed - totalOwe
    };
  }, [networkBalances]);

  // Group Details Calculations (Expenses, Spending and Individual Balances)
  const groupDetailCalculations = useMemo(() => {
    if (!activeGroup) return null;
    const gId = activeGroup.id;
    const gExpenses = expenses.filter(e => e.group_id === gId);
    const gSettlements = settlements.filter(s => s.group_id === gId);
    
    // Total spent in group
    const totalSpent = gExpenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);

    // Calculate how much each group member paid and owes in this group
    const members = groupMembers.filter(m => m.group_id === gId);
    const memberBalances = {};

    members.forEach(m => {
      const p = m.user_id ? profilesMap[m.user_id] : null;
      memberBalances[m.user_id || m.email] = {
        userId: m.user_id,
        email: m.email,
        displayName: p?.display_name || m.email.split('@')[0],
        avatarUrl: p?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${m.email}`,
        paid: 0,
        owed: 0,
        net: 0
      };
    });

    // 1. Add up what members paid
    gExpenses.forEach(e => {
      const payerKey = e.paid_by;
      if (memberBalances[payerKey]) {
        memberBalances[payerKey].paid += parseFloat(e.amount);
      }
    });

    // 2. Add up what members owe (splits)
    gExpenses.forEach(e => {
      const splits = expenseSplits.filter(s => s.expense_id === e.id);
      splits.forEach(s => {
        const debtorKey = s.user_id;
        if (memberBalances[debtorKey]) {
          memberBalances[debtorKey].owed += parseFloat(s.amount);
        }
      });
    });

    // 3. Process group settlements
    gSettlements.forEach(set => {
      const payerKey = set.payer_id;
      const payeeKey = set.payee_id;
      const amt = parseFloat(set.amount);

      if (memberBalances[payerKey]) {
        memberBalances[payerKey].paid += amt; // Treat settlement payment as "paid" to reduce debt
      }
      if (memberBalances[payeeKey]) {
        memberBalances[payeeKey].owed += amt; // Treat settlement receiving as "owed" to reduce credit
      }
    });

    // Compute net balance for each member
    Object.keys(memberBalances).forEach(key => {
      const mb = memberBalances[key];
      mb.net = mb.paid - mb.owed;
    });

    return {
      expenses: gExpenses,
      settlements: gSettlements,
      totalSpent,
      memberBalances
    };
  }, [activeGroup, expenses, expenseSplits, settlements, groupMembers, profilesMap]);

  // Friend Detail Expenses & Settlements
  const friendDetailTransactions = useMemo(() => {
    if (!activeFriend) return [];
    const fId = activeFriend.friend_id;
    const fEmail = activeFriend.friend_email;
    const myId = session.user.id;

    // Filter direct expenses (not in group) or group expenses where both are involved
    const directExpenses = expenses.filter(e => {
      if (e.group_id) return false;
      const isPaidByMe = e.paid_by === myId;
      const isPaidByFriend = e.paid_by === fId;
      const splits = expenseSplits.filter(s => s.expense_id === e.id);
      const isMeSplit = splits.some(s => s.user_id === myId);
      const isFriendSplit = splits.some(s => s.user_id === fId);

      return (isPaidByMe && isFriendSplit) || (isPaidByFriend && isMeSplit);
    });

    // Filter direct settlements
    const directSettlements = settlements.filter(s => {
      if (s.group_id) return false;
      return (s.payer_id === myId && s.payee_id === fId) || (s.payer_id === fId && s.payee_id === myId);
    });

    // Combine and sort by date descending
    const combined = [
      ...directExpenses.map(e => ({ ...e, type: 'expense' })),
      ...directSettlements.map(s => ({ ...s, type: 'settlement' }))
    ];

    return combined.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [activeFriend, expenses, expenseSplits, settlements, session]);

  // Timeline / Recent activity log
  const timelineActivity = useMemo(() => {
    if (!session?.user) return [];
    const myId = session.user.id;

    // Map expenses
    const expAct = expenses.map(e => {
      const payerProf = profilesMap[e.paid_by];
      const isPayerMe = e.paid_by === myId;
      const payerName = isPayerMe ? 'You' : (payerProf?.display_name || 'Someone');
      const groupName = e.group_id ? (groups.find(g => g.id === e.group_id)?.name || 'a group') : null;
      
      return {
        id: e.id,
        date: e.date,
        time: e.created_at,
        type: 'expense',
        title: e.description,
        amount: e.amount,
        text: `${payerName} added "${e.description}"${groupName ? ` in "${groupName}"` : ''}.`,
        paidBy: e.paid_by,
        creator: e.created_by,
        groupId: e.group_id
      };
    });

    // Map settlements
    const setAct = settlements.map(s => {
      const payerProf = profilesMap[s.payer_id];
      const payeeProf = profilesMap[s.payee_id];
      const isPayerMe = s.payer_id === myId;
      const isPayeeMe = s.payee_id === myId;
      
      const payerName = isPayerMe ? 'You' : (payerProf?.display_name || 'Someone');
      const payeeName = isPayeeMe ? 'you' : (payeeProf?.display_name || 'someone');
      const groupName = s.group_id ? (groups.find(g => g.id === s.group_id)?.name || 'a group') : null;

      return {
        id: s.id,
        date: s.date,
        time: s.created_at,
        type: 'settlement',
        title: 'Settled up',
        amount: s.amount,
        text: `${payerName} settled with ${payeeName}${groupName ? ` in "${groupName}"` : ''}.`,
        payerId: s.payer_id,
        payeeId: s.payee_id
      };
    });

    return [...expAct, ...setAct].sort((a, b) => new Date(b.time) - new Date(a.time));
  }, [expenses, settlements, groups, profilesMap, session]);

  // Auth Screen View
  if (!session && !authLoading) {
    return (
      <div className="auth-container">
        <div className="logo-container" style={{ justifyContent: 'center' }}>
          <img src="/logo192.png" className="logo-img" alt="logo" style={{ width: '48px', height: '48px' }} />
          <span className="logo-text" style={{ fontSize: '1.8rem' }}>SplitExp</span>
        </div>

        <div className="auth-card">
          <div className="auth-header">
            <h2>{isSignUp ? 'Create an Account' : 'Welcome Back'}</h2>
            <p>{isSignUp ? 'Sign up to start splitting bills with friends' : 'Log in to manage your shared expenses'}</p>
          </div>

          <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input
                className="form-input"
                type="email"
                placeholder="example@mail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                className="form-input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {authError && (
              <div style={{ color: 'var(--red-negative)', fontSize: '0.85rem', textAlign: 'center' }}>
                {authError}
              </div>
            )}

            <button className="btn-primary" type="submit" disabled={authLoading}>
              {authLoading ? 'Please Wait...' : isSignUp ? 'Create Account' : 'Log In'}
            </button>
          </form>

          <div className="auth-toggle">
            {isSignUp ? 'Already have an account?' : "Don't have an account yet?"}
            <button onClick={() => { setIsSignUp(!isSignUp); setAuthError(''); }}>
              {isSignUp ? 'Log In' : 'Sign Up'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
          <Info size={16} />
          <span>Syncs automatically with online Supabase DB</span>
        </div>
      </div>
    );
  }

  // Skeleton Loader View
  if (authLoading || (session && !profile && loading)) {
    return (
      <div style={{ padding: '40px 20px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="skeleton" style={{ width: '120px', height: '32px' }}></div>
          <div className="skeleton" style={{ width: '36px', height: '36px', borderRadius: '50%' }}></div>
        </div>
        <div className="skeleton skeleton-card" style={{ height: '100px' }}></div>
        <div className="skeleton skeleton-card" style={{ height: '50px' }}></div>
        <div className="skeleton skeleton-title"></div>
        <div className="skeleton skeleton-card"></div>
        <div className="skeleton skeleton-card"></div>
      </div>
    );
  }

  return (
    <>
      {/* 1. TOAST */}
      {toast && (
        <div className={`toast-msg ${toast.type}`}>
          {toast.type === 'success' ? <CheckCircle size={18} /> : <Info size={18} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 2. APP HEADER */}
      <header className="app-header">
        <div className="logo-container" onClick={() => { setActiveTab('dashboard'); setActiveGroup(null); setActiveFriend(null); }}>
          <img src="/logo192.png" className="logo-img" alt="logo" />
          <span className="logo-text">SplitExp</span>
        </div>

        <div className="header-actions">
          {showInstallBtn && (
            <button className="install-btn" onClick={handleInstallApp}>
              <Smartphone size={14} />
              <span>Install</span>
            </button>
          )}

          <button className="avatar-btn" onClick={() => setHeaderDropdown(!headerDropdown)}>
            <img src={profile?.avatar_url || 'https://api.dicebear.com/7.x/initials/svg?seed=user'} alt="Avatar" />
          </button>

          {headerDropdown && (
            <div className="dropdown-menu">
              <div className="dropdown-item" onClick={() => { setActiveTab('settings'); setHeaderDropdown(false); }}>
                <Settings size={16} />
                <span>Settings</span>
              </div>
              <div className="dropdown-item" onClick={() => { fetchData(); setHeaderDropdown(false); showToast('Data refreshed'); }}>
                <RefreshCw size={16} />
                <span>Refresh Data</span>
              </div>
              <div className="dropdown-item logout" onClick={handleSignOut}>
                <LogOut size={16} />
                <span>Log Out</span>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* 3. ACTIVE TAB CONTENTS */}
      <main className="app-content">
        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--primary)', fontSize: '0.8rem', justifyContent: 'center' }}>
            <RefreshCw size={14} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
            <span>Updating database...</span>
          </div>
        )}

        {/* --- DASHBOARD TAB --- */}
        {activeTab === 'dashboard' && !activeGroup && !activeFriend && (
          <>
            <div className="dashboard-balances">
              <div className="balance-col">
                <span className="balance-label">Total Balance</span>
                <span className={`balance-val ${totals.net > 0 ? 'positive' : totals.net < 0 ? 'negative' : 'neutral'}`}>
                  {totals.net >= 0 ? '+' : '-'}${Math.abs(totals.net).toFixed(2)}
                </span>
              </div>
              <div className="balance-col">
                <span className="balance-label">You owe</span>
                <span className="balance-val negative">${totals.owe.toFixed(2)}</span>
              </div>
              <div className="balance-col">
                <span className="balance-label">You are owed</span>
                <span className="balance-val positive">${totals.owed.toFixed(2)}</span>
              </div>
            </div>

            <div className="actions-row">
              <button className="btn-action-primary" onClick={() => openAddExpenseModal()}>
                <Plus size={18} />
                <span>Add Bill</span>
              </button>
              <button className="btn-action-secondary" onClick={() => openSettleUpModal()}>
                <CheckCircle size={18} />
                <span>Settle Up</span>
              </button>
            </div>

            <div>
              <div className="section-header">
                <h3 className="section-title">Balances with Friends</h3>
                <button className="btn-link" onClick={() => setActiveTab('friends')}>Manage</button>
              </div>

              <div className="items-list" style={{ marginTop: '10px' }}>
                {Object.values(networkBalances).filter(b => b.amount !== 0).length === 0 ? (
                  <div className="empty-state">
                    <Users />
                    <p>All settled up! No outstanding balances with any friends.</p>
                  </div>
                ) : (
                  Object.values(networkBalances)
                    .filter(b => b.amount !== 0)
                    .sort((a, b) => b.amount - a.amount)
                    .map(b => (
                      <div
                        className="list-item-card"
                        key={b.id}
                        onClick={() => {
                          const f = friendships.find(fr => fr.friend_id === b.id);
                          if (f) {
                            setActiveFriend(f);
                          } else {
                            // Create a temporary friend view structure
                            setActiveFriend({
                              id: null,
                              friend_id: b.id,
                              friend_email: b.email
                            });
                          }
                        }}
                      >
                        <div className="list-item-left">
                          <div className="list-item-avatar">
                            <img src={b.avatarUrl} alt={b.displayName} />
                          </div>
                          <div className="list-item-info">
                            <span className="list-item-name">{b.displayName}</span>
                            <span className="list-item-sub">
                              {b.amount > 0 ? 'owes you' : 'you owe'}
                            </span>
                          </div>
                        </div>
                        <div className="list-item-right">
                          <span className={`list-item-amount ${b.amount > 0 ? 'positive' : 'negative'}`}>
                            ${Math.abs(b.amount).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          </>
        )}

        {/* --- GROUPS TAB --- */}
        {activeTab === 'groups' && !activeGroup && (
          <>
            <div className="section-header">
              <h3 className="section-title">Your Groups</h3>
              <button className="btn-action-primary" style={{ padding: '8px 12px', fontSize: '0.85rem' }} onClick={() => setShowCreateGroup(true)}>
                <Plus size={16} />
                <span>Create Group</span>
              </button>
            </div>

            <div className="items-list">
              {groups.length === 0 ? (
                <div className="empty-state">
                  <Users />
                  <p>You haven't joined any groups yet. Create one above to split travel or rent expenses.</p>
                </div>
              ) : (
                groups.map(g => {
                  // Calculate group spending totals
                  const gExps = expenses.filter(e => e.group_id === g.id);
                  const totalSpent = gExps.reduce((sum, e) => sum + parseFloat(e.amount), 0);
                  
                  return (
                    <div className="list-item-card" key={g.id} onClick={() => setActiveGroup(g)}>
                      <div className="list-item-left">
                        <div className="list-item-avatar" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                          <Users size={20} />
                        </div>
                        <div className="list-item-info">
                          <span className="list-item-name">{g.name}</span>
                          <span className="list-item-sub">{g.description || 'No description'}</span>
                        </div>
                      </div>
                      <div className="list-item-right">
                        <span className="list-item-status">Spending</span>
                        <div className="list-item-amount" style={{ color: 'var(--text-primary)' }}>
                          ${totalSpent.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* --- GROUP DETAILS VIEW --- */}
        {activeGroup && (
          <>
            <button className="back-link" onClick={() => setActiveGroup(null)}>
              <ArrowLeft size={16} />
              <span>Back to Groups</span>
            </button>

            <div className="detail-header-card">
              <div className="detail-header-main">
                <div className="detail-avatar" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                  <Users size={28} />
                </div>
                <div className="detail-title-container">
                  <span className="detail-title">{activeGroup.name}</span>
                  <span className="detail-subtitle">{activeGroup.description || 'Shared group expense board'}</span>
                </div>
              </div>

              <div className="detail-stats">
                <div className="detail-stat-box">
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>TOTAL GROUP SPEND</span>
                  <span style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                    ${groupDetailCalculations?.totalSpent.toFixed(2) || '0.00'}
                  </span>
                </div>
                <div className="detail-stat-box" style={{ textAlign: 'right' }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>YOUR NET BALANCE</span>
                  {(() => {
                    const myKey = session.user.id;
                    const balObj = groupDetailCalculations?.memberBalances[myKey];
                    const bal = balObj?.net || 0;
                    return (
                      <span className={bal > 0 ? 'positive' : bal < 0 ? 'negative' : 'neutral'} style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                        {bal > 0 ? 'Owed: +' : bal < 0 ? 'Owe: -' : ''}${Math.abs(bal).toFixed(2)}
                      </span>
                    );
                  })()}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                <button
                  className="btn-action-primary"
                  style={{ flex: 1, padding: '8px', fontSize: '0.85rem' }}
                  onClick={() => openAddExpenseModal(activeGroup.id)}
                >
                  <Plus size={16} />
                  <span>Add Expense</span>
                </button>
                <button
                  className="btn-action-secondary"
                  style={{ flex: 1, padding: '8px', fontSize: '0.85rem' }}
                  onClick={() => openSettleUpModal(activeGroup.id)}
                >
                  <CheckCircle size={16} />
                  <span>Settle Group</span>
                </button>
                <button
                  className="btn-action-secondary"
                  style={{ padding: '8px', width: '40px' }}
                  onClick={() => setShowInviteMember(true)}
                  title="Add Member"
                >
                  <UserPlus size={16} />
                </button>
                {activeGroup.created_by === session.user.id && (
                  <button
                    className="btn-action-secondary"
                    style={{ padding: '8px', width: '40px', color: 'var(--red-negative)', borderColor: 'var(--red-negative)' }}
                    onClick={() => handleDeleteGroup(activeGroup.id)}
                    title="Delete Group"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* Group members balances drawer */}
            <div>
              <h4 style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>Group Balances</h4>
              <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '8px' }}>
                {groupDetailCalculations && Object.values(groupDetailCalculations.memberBalances).map(mb => (
                  <div
                    key={mb.userId || mb.email}
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '12px',
                      padding: '10px 14px',
                      minWidth: '110px',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <img src={mb.avatarUrl} alt={mb.displayName} style={{ width: '32px', height: '32px', borderRadius: '50%' }} />
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, display: 'block', maxWidth: '80px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {mb.userId === session.user.id ? 'You' : mb.displayName}
                    </span>
                    <span className={mb.net > 0 ? 'positive' : mb.net < 0 ? 'negative' : 'neutral'} style={{ fontSize: '0.8rem', fontWeight: 800 }}>
                      {mb.net > 0 ? '+' : mb.net < 0 ? '-' : ''}${Math.abs(mb.net).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Expenses timeline in group */}
            <div>
              <h4 style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>Group Expenses</h4>
              <div className="items-list">
                {groupDetailCalculations?.expenses.length === 0 ? (
                  <div className="empty-state" style={{ padding: '20px' }}>
                    <FileText />
                    <p>No expenses listed here yet. Tap "Add Expense" to get started.</p>
                  </div>
                ) : (
                  groupDetailCalculations?.expenses.map(e => {
                    const payerProf = profilesMap[e.paid_by];
                    const payerName = e.paid_by === session.user.id ? 'You' : (payerProf?.display_name || 'Someone');
                    const categoryData = CATEGORIES[e.exp_category || e.category || 'other'];
                    const CatIcon = categoryData?.icon || FileText;
                    
                    const d = new Date(e.date);
                    const day = d.getDate();
                    const month = d.toLocaleString('default', { month: 'short' }).toUpperCase();
                    
                    // Retrieve what current user owes for this expense
                    const split = expenseSplits.find(s => s.expense_id === e.id && s.user_id === session.user.id);
                    
                    return (
                      <div className="timeline-card" key={e.id}>
                        <div className="timeline-left">
                          <div className="timeline-date-box">
                            <span style={{ fontSize: '0.6rem' }}>{month}</span>
                            <span className="timeline-day">{day}</span>
                          </div>
                          <div className="timeline-category-icon" style={{ color: categoryData?.color, backgroundColor: `${categoryData?.color}15` }}>
                            <CatIcon size={18} />
                          </div>
                          <div className="timeline-info">
                            <span className="timeline-desc">{e.description}</span>
                            <span className="timeline-payer">Paid by {payerName}</span>
                          </div>
                        </div>

                        <div className="timeline-right">
                          <div className="timeline-amount-col">
                            <span className="timeline-amount-label">Amount</span>
                            <span className="timeline-val">${parseFloat(e.amount).toFixed(2)}</span>
                          </div>
                          <div className="timeline-amount-col" style={{ width: '60px' }}>
                            {e.paid_by === session.user.id ? (
                              <>
                                <span className="timeline-amount-label" style={{ color: 'var(--green-positive)' }}>You lent</span>
                                <span className="timeline-val positive">
                                  ${(parseFloat(e.amount) - (split ? parseFloat(split.amount) : 0)).toFixed(2)}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="timeline-amount-label" style={{ color: 'var(--red-negative)' }}>You owe</span>
                                <span className="timeline-val negative">
                                  ${split ? parseFloat(split.amount).toFixed(2) : '0.00'}
                                </span>
                              </>
                            )}
                          </div>
                          {e.created_by === session.user.id && (
                            <button
                              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', paddingLeft: '4px' }}
                              onClick={() => handleDeleteExpense(e.id)}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        )}

        {/* --- FRIENDS TAB --- */}
        {activeTab === 'friends' && !activeFriend && (
          <>
            <div className="section-header">
              <h3 className="section-title">Your Friends</h3>
              <button className="btn-action-primary" style={{ padding: '8px 12px', fontSize: '0.85rem' }} onClick={() => setShowAddFriend(true)}>
                <UserPlus size={16} />
                <span>Add Friend</span>
              </button>
            </div>

            <div className="items-list">
              {friendships.length === 0 ? (
                <div className="empty-state">
                  <User />
                  <p>No friends added yet. Add friends by email to split individual bills directly.</p>
                </div>
              ) : (
                friendships.map(f => {
                  const resolvedId = f.friend_id;
                  const friendProf = resolvedId ? profilesMap[resolvedId] : null;
                  const displayName = friendProf?.display_name || f.friend_email.split('@')[0];
                  const avatarUrl = friendProf?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${f.friend_email}`;
                  
                  // Get balance
                  const bal = resolvedId ? (networkBalances[resolvedId]?.amount || 0) : 0;

                  return (
                    <div className="list-item-card" key={f.id} onClick={() => setActiveFriend(f)}>
                      <div className="list-item-left">
                        <div className="list-item-avatar">
                          <img src={avatarUrl} alt={displayName} />
                        </div>
                        <div className="list-item-info">
                          <span className="list-item-name">{displayName}</span>
                          <span className="list-item-sub">
                            {resolvedId ? f.friend_email : 'Pending Invite (Not registered)'}
                          </span>
                        </div>
                      </div>
                      <div className="list-item-right">
                        {resolvedId ? (
                          bal !== 0 ? (
                            <>
                              <span className="list-item-status">{bal > 0 ? 'owes you' : 'you owe'}</span>
                              <div className={`list-item-amount ${bal > 0 ? 'positive' : 'negative'}`}>
                                ${Math.abs(bal).toFixed(2)}
                              </div>
                            </>
                          ) : (
                            <span className="list-item-status" style={{ color: 'var(--text-muted)' }}>Settled Up</span>
                          )
                        ) : (
                          <span className="list-item-status" style={{ color: 'var(--neutral-gray)' }}>Invited</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* --- FRIEND DETAILS VIEW --- */}
        {activeFriend && (
          <>
            <button className="back-link" onClick={() => setActiveFriend(null)}>
              <ArrowLeft size={16} />
              <span>Back to Friends</span>
            </button>

            {(() => {
              const friendId = activeFriend.friend_id;
              const friendProf = friendId ? profilesMap[friendId] : null;
              const displayName = friendProf?.display_name || activeFriend.friend_email.split('@')[0];
              const avatarUrl = friendProf?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${activeFriend.friend_email}`;
              const bal = friendId ? (networkBalances[friendId]?.amount || 0) : 0;

              return (
                <>
                  <div className="detail-header-card">
                    <div className="detail-header-main">
                      <div className="detail-avatar">
                        <img src={avatarUrl} alt={displayName} />
                      </div>
                      <div className="detail-title-container">
                        <span className="detail-title">{displayName}</span>
                        <span className="detail-subtitle">{activeFriend.friend_email}</span>
                      </div>
                    </div>

                    <div className="detail-stats">
                      <div className="detail-stat-box">
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>CONNECTION STATUS</span>
                        <span style={{ fontWeight: 700, fontSize: '0.95rem', color: friendId ? 'var(--green-positive)' : 'var(--neutral-gray)' }}>
                          {friendId ? 'Connected User' : 'Pending Invitation'}
                        </span>
                      </div>
                      <div className="detail-stat-box" style={{ textAlign: 'right' }}>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>NET STANDING</span>
                        <span className={bal > 0 ? 'positive' : bal < 0 ? 'negative' : 'neutral'} style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                          {bal > 0 ? 'Owes you: +' : bal < 0 ? 'You owe: -' : 'Settled '}${Math.abs(bal).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                      {friendId && (
                        <>
                          <button
                            className="btn-action-primary"
                            style={{ flex: 1, padding: '8px', fontSize: '0.85rem' }}
                            onClick={() => openAddExpenseModal('', activeFriend.id)}
                          >
                            <Plus size={16} />
                            <span>Add Bill</span>
                          </button>
                          <button
                            className="btn-action-secondary"
                            style={{ flex: 1, padding: '8px', fontSize: '0.85rem' }}
                            onClick={() => openSettleUpModal('', activeFriend.id)}
                          >
                            <CheckCircle size={16} />
                            <span>Settle Up</span>
                          </button>
                        </>
                      )}
                      {activeFriend.id && (
                        <button
                          className="btn-action-secondary"
                          style={{ padding: '8px', width: '40px', color: 'var(--red-negative)', borderColor: 'var(--red-negative)' }}
                          onClick={() => handleDeleteFriend(activeFriend.id)}
                          title="Remove Friend"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Transaction log between friend */}
                  <div>
                    <h4 style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', marginBottom: '10px' }}>Direct Transactions</h4>
                    <div className="items-list">
                      {friendDetailTransactions.length === 0 ? (
                        <div className="empty-state" style={{ padding: '20px' }}>
                          <FileText />
                          <p>No direct expenses or payments recorded with this friend.</p>
                        </div>
                      ) : (
                        friendDetailTransactions.map(t => {
                          const isExpense = t.type === 'expense';
                          const categoryData = isExpense ? CATEGORIES[t.exp_category || t.category || 'other'] : null;
                          const CatIcon = isExpense ? (categoryData?.icon || FileText) : CheckCircle;
                          
                          const d = new Date(t.date);
                          const day = d.getDate();
                          const month = d.toLocaleString('default', { month: 'short' }).toUpperCase();
                          
                          const myId = session.user.id;

                          return (
                            <div className="timeline-card" key={t.id}>
                              <div className="timeline-left">
                                <div className="timeline-date-box">
                                  <span style={{ fontSize: '0.6rem' }}>{month}</span>
                                  <span className="timeline-day">{day}</span>
                                </div>
                                <div className="timeline-category-icon" style={{ color: isExpense ? categoryData?.color : 'var(--green-positive)', backgroundColor: isExpense ? `${categoryData?.color}15` : 'var(--green-positive-bg)' }}>
                                  <CatIcon size={18} />
                                </div>
                                <div className="timeline-info">
                                  <span className="timeline-desc">{isExpense ? t.description : 'Settle Up Payment'}</span>
                                  <span className="timeline-payer">
                                    {isExpense 
                                      ? `Paid by ${t.paid_by === myId ? 'You' : displayName}`
                                      : `${t.payer_id === myId ? 'You' : displayName} paid ${t.payee_id === myId ? 'you' : displayName}`
                                    }
                                  </span>
                                </div>
                              </div>

                              <div className="timeline-right">
                                <div className="timeline-amount-col">
                                  <span className="timeline-amount-label">Amount</span>
                                  <span className="timeline-val" style={{ color: !isExpense ? 'var(--green-positive)' : 'var(--text-primary)' }}>
                                    ${parseFloat(t.amount).toFixed(2)}
                                  </span>
                                </div>
                                <div className="timeline-amount-col" style={{ width: '70px' }}>
                                  {isExpense ? (
                                    t.paid_by === myId ? (
                                      <>
                                        <span className="timeline-amount-label" style={{ color: 'var(--green-positive)' }}>You lent</span>
                                        <span className="timeline-val positive">
                                          ${(parseFloat(t.amount) / 2).toFixed(2)}
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <span className="timeline-amount-label" style={{ color: 'var(--red-negative)' }}>You owe</span>
                                        <span className="timeline-val negative">
                                          ${(parseFloat(t.amount) / 2).toFixed(2)}
                                        </span>
                                      </>
                                    )
                                  ) : (
                                    <>
                                      <span className="timeline-amount-label" style={{ color: 'var(--text-muted)' }}>Status</span>
                                      <span className="timeline-val" style={{ color: 'var(--green-positive)', fontSize: '0.8rem' }}>Settled</span>
                                    </>
                                  )}
                                </div>
                                {isExpense && t.created_by === myId && (
                                  <button
                                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', paddingLeft: '4px' }}
                                    onClick={() => handleDeleteExpense(t.id)}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </>
        )}

        {/* --- ACTIVITY LOG TAB --- */}
        {activeTab === 'activity' && (
          <>
            <h3 className="section-title">Recent Activity</h3>
            <div className="items-list">
              {timelineActivity.length === 0 ? (
                <div className="empty-state">
                  <History />
                  <p>No activity yet. Expenses and payments you create will appear here in chronological order.</p>
                </div>
              ) : (
                timelineActivity.map(act => (
                  <div className="activity-card" key={act.id}>
                    <div className={`activity-icon ${act.type === 'settlement' ? 'settlement' : ''}`}>
                      {act.type === 'settlement' ? <CheckCircle size={18} /> : <DollarSign size={18} />}
                    </div>
                    <div className="activity-info">
                      <span className="activity-text">{act.text}</span>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700, color: act.type === 'settlement' ? 'var(--green-positive)' : 'var(--text-primary)' }}>
                        ${parseFloat(act.amount).toFixed(2)}
                      </span>
                      <span className="activity-time">{new Date(act.time).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* --- SETTINGS TAB --- */}
        {activeTab === 'settings' && (
          <>
            <h3 className="section-title">Account Settings</h3>
            <div className="settings-list">
              <div className="settings-card">
                <div className="profile-summary">
                  <div className="detail-avatar" style={{ width: '48px', height: '48px', margin: 0 }}>
                    <img src={profile?.avatar_url || 'https://api.dicebear.com/7.x/initials/svg?seed=user'} alt="Avatar" />
                  </div>
                  <div className="profile-details">
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>{profile?.display_name || 'Set Name'}</span>
                      <Edit2 size={14} style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={() => setShowEditName(true)} />
                    </h3>
                    <p>{profile?.email}</p>
                  </div>
                </div>

                <div className="settings-row" onClick={() => setShowEditName(true)}>
                  <span>Edit display name</span>
                  <ChevronRight size={18} />
                </div>
                <div className="settings-row" onClick={() => { fetchData(); showToast('Data updated'); }}>
                  <span>Refresh database sync</span>
                  <ChevronRight size={18} />
                </div>
              </div>

              <div className="settings-card" style={{ padding: '10px 20px' }}>
                <div className="settings-row logout" onClick={handleSignOut}>
                  <span>Sign Out</span>
                  <LogOut size={18} />
                </div>
              </div>

              <div style={{ textAlign: 'center', padding: '10px', color: 'var(--text-muted)', fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span>SplitExp Web Portal & PWA App v1.0.0</span>
                <span>Powered by Supabase Auth & PostgreSQL</span>
              </div>
            </div>
          </>
        )}
      </main>

      {/* 4. BOTTOM NAVIGATION BAR */}
      <nav className="bottom-nav">
        <button
          className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => { setActiveTab('dashboard'); setActiveGroup(null); setActiveFriend(null); }}
        >
          <LayoutDashboard />
          <span>Dashboard</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'groups' ? 'active' : ''}`}
          onClick={() => { setActiveTab('groups'); setActiveGroup(null); setActiveFriend(null); }}
        >
          <Users />
          <span>Groups</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'friends' ? 'active' : ''}`}
          onClick={() => { setActiveTab('friends'); setActiveGroup(null); setActiveFriend(null); }}
        >
          <User />
          <span>Friends</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'activity' ? 'active' : ''}`}
          onClick={() => { setActiveTab('activity'); setActiveGroup(null); setActiveFriend(null); }}
        >
          <History />
          <span>Activity</span>
        </button>

        <button
          className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => { setActiveTab('settings'); setActiveGroup(null); setActiveFriend(null); }}
        >
          <Settings />
          <span>Settings</span>
        </button>
      </nav>

      {/* --- ADD EXPENSE MODAL --- */}
      {showAddExpense && (
        <div className="modal-overlay" onClick={() => setShowAddExpense(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Add an Expense</span>
              <button className="modal-close" onClick={() => setShowAddExpense(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddExpenseSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">With Group (Optional)</label>
                <select
                  className="form-input"
                  style={{ background: 'var(--bg-secondary)' }}
                  value={expGroupId}
                  onChange={(e) => handleExpenseGroupChange(e.target.value)}
                >
                  <option value="">No Group (Direct Friend split)</option>
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <input
                  className="form-input"
                  type="text"
                  placeholder="e.g., Dinner, Groceries"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Amount ($)</label>
                <input
                  className="form-input"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Paid By</label>
                <select
                  className="form-input"
                  style={{ background: 'var(--bg-secondary)' }}
                  value={expPaidBy}
                  onChange={(e) => setExpPaidBy(e.target.value)}
                >
                  <option value={session.user.id}>You</option>
                  {/* Show other participants who are profiles */}
                  {expGroupId ? (
                    groupMembers
                      .filter(m => m.group_id === expGroupId && m.user_id && m.user_id !== session.user.id)
                      .map(m => {
                        const prof = profilesMap[m.user_id];
                        return (
                          <option key={m.user_id} value={m.user_id}>
                            {prof?.display_name || m.email}
                          </option>
                        );
                      })
                  ) : (
                    friendships
                      .filter(f => f.friend_id)
                      .map(f => {
                        const prof = profilesMap[f.friend_id];
                        return (
                          <option key={f.friend_id} value={f.friend_id}>
                            {prof?.display_name || f.friend_email}
                          </option>
                        );
                      })
                  )}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Splitting Mode (Split Equally)</label>
                <div className="split-selector">
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    Select who is involved in this bill:
                  </span>
                  
                  {/* Show creator/current user */}
                  <div className="member-split-row">
                    <label className="split-checkbox-label">
                      <input
                        type="checkbox"
                        checked={expParticipants.includes(session.user.id)}
                        onChange={() => handleParticipantToggle(session.user.id)}
                      />
                      <span>You (Split share)</span>
                    </label>
                    {expAmount && expParticipants.includes(session.user.id) && (
                      <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                        ${(parseFloat(expAmount) / expParticipants.length).toFixed(2)}
                      </span>
                    )}
                  </div>

                  {/* Show group members or friends */}
                  {expGroupId ? (
                    groupMembers
                      .filter(m => m.group_id === expGroupId && (m.user_id || m.email) !== session.user.id)
                      .map(m => {
                        const key = m.user_id || m.email;
                        const label = m.user_id ? (profilesMap[m.user_id]?.display_name || m.email) : `${m.email} (Pending)`;
                        return (
                          <div className="member-split-row" key={key}>
                            <label className="split-checkbox-label">
                              <input
                                type="checkbox"
                                checked={expParticipants.includes(key)}
                                onChange={() => handleParticipantToggle(key)}
                              />
                              <span>{label}</span>
                            </label>
                            {expAmount && expParticipants.includes(key) && (
                              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                                ${(parseFloat(expAmount) / expParticipants.length).toFixed(2)}
                              </span>
                            )}
                          </div>
                        );
                      })
                  ) : (
                    friendships.map(f => {
                      const key = f.friend_id || f.friend_email;
                      const label = f.friend_id ? (profilesMap[f.friend_id]?.display_name || f.friend_email) : `${f.friend_email} (Pending)`;
                      
                      // For direct splits, we only split with the selected friend(s)
                      return (
                        <div className="member-split-row" key={key}>
                          <label className="split-checkbox-label">
                            <input
                              type="checkbox"
                              checked={expParticipants.includes(key)}
                              onChange={() => handleParticipantToggle(key)}
                            />
                            <span>{label}</span>
                          </label>
                          {expAmount && expParticipants.includes(key) && (
                            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                              ${(parseFloat(expAmount) / expParticipants.length).toFixed(2)}
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Category</label>
                <div className="category-grid">
                  {Object.keys(CATEGORIES).map(catKey => {
                    const cat = CATEGORIES[catKey];
                    const CatIcon = cat.icon;
                    return (
                      <div
                        className={`category-pill ${expCategory === catKey ? 'selected' : ''}`}
                        key={catKey}
                        onClick={() => setExpCategory(catKey)}
                      >
                        <CatIcon />
                        <span>{cat.label.split(' ')[0]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Date</label>
                <input
                  className="form-input"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  required
                />
              </div>

              <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: '10px' }}>
                Save Expense
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- SETTLE UP MODAL --- */}
      {showSettleUp && (
        <div className="modal-overlay" onClick={() => setShowSettleUp(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Record a Payment</span>
              <button className="modal-close" onClick={() => setShowSettleUp(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSettleUpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Inside Group (Optional)</label>
                <select
                  className="form-input"
                  style={{ background: 'var(--bg-secondary)' }}
                  value={settleGroupId}
                  onChange={(e) => setSettleGroupId(e.target.value)}
                >
                  <option value="">No Group (Direct payment)</option>
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Payer (Who paid?)</label>
                <select
                  className="form-input"
                  style={{ background: 'var(--bg-secondary)' }}
                  value={settlePayer}
                  onChange={(e) => setSettlePayer(e.target.value)}
                >
                  <option value={session.user.id}>You</option>
                  {settleGroupId ? (
                    groupMembers
                      .filter(m => m.group_id === settleGroupId && m.user_id && m.user_id !== session.user.id)
                      .map(m => (
                        <option key={m.user_id} value={m.user_id}>
                          {profilesMap[m.user_id]?.display_name || m.email}
                        </option>
                      ))
                  ) : (
                    friendships
                      .filter(f => f.friend_id)
                      .map(f => (
                        <option key={f.friend_id} value={f.friend_id}>
                          {profilesMap[f.friend_id]?.display_name || f.friend_email}
                        </option>
                      ))
                  )}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Payee (Who was paid?)</label>
                <select
                  className="form-input"
                  style={{ background: 'var(--bg-secondary)' }}
                  value={settlePayee}
                  onChange={(e) => setSettlePayee(e.target.value)}
                  required
                >
                  <option value="">Select receiver...</option>
                  {/* If payer is you, display friends. If payer is someone else, receiver is you */}
                  {settlePayer === session.user.id ? (
                    settleGroupId ? (
                      groupMembers
                        .filter(m => m.group_id === settleGroupId && m.user_id && m.user_id !== session.user.id)
                        .map(m => (
                          <option key={m.user_id} value={m.user_id}>
                            {profilesMap[m.user_id]?.display_name || m.email}
                          </option>
                        ))
                    ) : (
                      friendships
                        .filter(f => f.friend_id)
                        .map(f => (
                          <option key={f.friend_id} value={f.friend_id}>
                            {profilesMap[f.friend_id]?.display_name || f.friend_email}
                          </option>
                        ))
                    )
                  ) : (
                    <option value={session.user.id}>You</option>
                  )}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Amount ($)</label>
                <input
                  className="form-input"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  required
                />
              </div>

              <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: '10px' }}>
                Record Settlement
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- CREATE GROUP MODAL --- */}
      {showCreateGroup && (
        <div className="modal-overlay" onClick={() => setShowCreateGroup(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Create a New Group</span>
              <button className="modal-close" onClick={() => setShowCreateGroup(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Group Name</label>
                <input
                  className="form-input"
                  type="text"
                  placeholder="e.g., Trip to Bali, Apartment 3B"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description (Optional)</label>
                <input
                  className="form-input"
                  type="text"
                  placeholder="e.g., Rent and utility bills splitting"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                />
              </div>

              <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: '10px' }}>
                Create Group
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- ADD FRIEND MODAL --- */}
      {showAddFriend && (
        <div className="modal-overlay" onClick={() => setShowAddFriend(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Add Friend by Email</span>
              <button className="modal-close" onClick={() => setShowAddFriend(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddFriend} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Friend's Email Address</label>
                <input
                  className="form-input"
                  type="email"
                  placeholder="friend@mail.com"
                  value={friendEmailInput}
                  onChange={(e) => setFriendEmailInput(e.target.value)}
                  required
                />
              </div>

              <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: '10px' }}>
                Add Friend
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- INVITE GROUP MEMBER MODAL --- */}
      {showInviteMember && (
        <div className="modal-overlay" onClick={() => setShowInviteMember(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Invite Member to Group</span>
              <button className="modal-close" onClick={() => setShowInviteMember(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleInviteMember} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">Member's Email Address</label>
                <input
                  className="form-input"
                  type="email"
                  placeholder="member@mail.com"
                  value={memberEmailInput}
                  onChange={(e) => setMemberEmailInput(e.target.value)}
                  required
                />
              </div>

              <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: '10px' }}>
                Add to Group
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- EDIT DISPLAY NAME MODAL --- */}
      {showEditName && (
        <div className="modal-overlay" onClick={() => setShowEditName(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="modal-title">Edit Display Name</span>
              <button className="modal-close" onClick={() => setShowEditName(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpdateProfileName} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label className="form-label">New Display Name</label>
                <input
                  className="form-input"
                  type="text"
                  placeholder="John Doe"
                  value={newNameInput}
                  onChange={(e) => setNewNameInput(e.target.value)}
                  required
                />
              </div>

              <button className="btn-primary" type="submit" disabled={loading} style={{ marginTop: '10px' }}>
                Save Name
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
