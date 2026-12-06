// Firebase Compat SDK (10.8.0) loaded via index.html
const firebase = window.firebase;

const firebaseConfig = {
    apiKey: "AIzaSyCElkzEypV_0EhAewvqQtGZ9in1ER3T7M4",
    authDomain: "interact-club-727bf.firebaseapp.com",
    projectId: "interact-club-727bf",
    storageBucket: "interact-club-727bf.firebasestorage.app",
    messagingSenderId: "258037151046",
    appId: "1:258037151046:web:c58343e4af191c090a6147",
    measurementId: "G-SXWECDWW5W"
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
export const auth = firebase.auth();
export const db = firebase.firestore();


export function friendlyAuthError(err, lang) {
    const code = err?.code || '';
    const mn = lang === 'mn';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        return mn ? 'И-мэйл эсвэл нууц үг буруу байна. Дахин шалгаад оролдоно уу.' : 'Incorrect email or password. Please check your credentials and try again.';
    }
    if (code === 'auth/invalid-email') {
        return mn ? 'И-мэйл хаягийн хэлбэр буруу байна.' : 'Please enter a valid email address.';
    }
    if (code === 'auth/too-many-requests') {
        return mn ? 'Хэт олон удаа буруу оролдсон байна. Түр хүлээгээд дахин оролдоно уу.' : 'Too many attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/network-request-failed') {
        return mn ? 'Сүлжээний холболт амжилтгүй боллоо. Интернэт холболтоо шалгана уу.' : 'Network error. Please check your internet connection and try again.';
    }
    if (code === 'auth/email-already-in-use') {
        return mn ? 'Энэ и-мэйл аль хэдийн бүртгэгдсэн байна. Нэвтрэх хэсгээр орно уу.' : 'This email is already registered. Please sign in instead.';
    }
    if (code === 'auth/weak-password') {
        return mn ? 'Нууц үг хамгийн багадаа 6 тэмдэгттэй байх ёстой.' : 'Password must be at least 6 characters.';
    }
    return err?.message || String(err);
}
