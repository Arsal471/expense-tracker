import { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  sendPasswordResetEmail,
  sendEmailVerification,
} from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { clearLocalData } from "../data/clear";
import { stopPush } from "../utils/push";

// 🪪 AuthContext tells the whole app who is logged in
const AuthContext = createContext();

// After clicking the verification link, Firebase shows a "Continue" button back to our app.
// (The domain must be listed under Firebase → Authentication → Settings → Authorized domains.)
async function sendVerification(user) {
  try {
    await sendEmailVerification(user, { url: window.location.origin + "/" });
  } catch (err) {
    // Domain not authorized yet? Still send the email, just without the "Continue" button.
    if (err.code === "auth/unauthorized-continue-uri" || err.code === "auth/invalid-continue-uri") {
      await sendEmailVerification(user);
    } else {
      throw err;
    }
  }
}

// The login token says whether the email is verified, and a token from before that stays in use for up to an hour.
// The server looks at the token: with an old one it hides invitations and refuses to save. So get a new one, once.
async function renewToken(user) {
  const key = "token_ok_" + user.uid;
  if (!user.emailVerified || localStorage.getItem(key)) return;
  const { claims } = await user.getIdTokenResult();
  if (!claims.email_verified) await user.getIdToken(true);
  localStorage.setItem(key, "1");
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = nobody logged in
  const [loading, setLoading] = useState(true); // true while Firebase checks the session
  // Firebase updates the same user object in place (e.g. after reload()),
  // so we bump this counter to tell React "something changed, re-render".
  const [, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);

  useEffect(() => {
    // Firebase notifies us on every login/logout (and remembers the session across refreshes)
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && navigator.onLine) {
        // never longer than 4 seconds: a slow network must not keep the app closed
        await Promise.race([renewToken(firebaseUser), new Promise((done) => setTimeout(done, 4000))]).catch((err) => console.error("Token:", err));
        if (auth.currentUser !== firebaseUser) return; // logged out meanwhile
      }
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe; // 🧹 cleanup: stop listening
  }, []);

  async function signup(name, email, password) {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(result.user, { displayName: name });
    await sendVerification(result.user); // 📧 verification email
    refresh(); // show the name immediately
  }

  function login(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  function loginWithGoogle() {
    return signInWithPopup(auth, googleProvider);
  }

  function resetPassword(email) {
    return sendPasswordResetEmail(auth, email);
  }

  function resendVerification() {
    return sendVerification(auth.currentUser);
  }

  // Ask Firebase for the latest user info (has the email been verified yet?)
  async function reloadUser() {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await renewToken(auth.currentUser); // before the app opens, see above
    refresh();
    return auth.currentUser.emailVerified;
  }

  async function updateName(name) {
    await updateProfile(auth.currentUser, { displayName: name });
    refresh();
  }

  // Firebase wants to see the current password again before it changes it
  async function changePassword(current, next) {
    const me = auth.currentUser;
    await reauthenticateWithCredential(me, EmailAuthProvider.credential(me.email, current));
    await updatePassword(me, next);
  }

  async function logout() {
    await stopPush(); // no more messages for this user on this phone
    await clearLocalData(() => signOut(auth));
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signup,
        login,
        loginWithGoogle,
        resetPassword,
        resendVerification,
        reloadUser,
        logout,
        updateName,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
