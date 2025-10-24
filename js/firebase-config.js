// js/firebase-config.js
const firebaseConfig = {
 apiKey: "AIzaSyAh7jtO_o5nFqaL0KW4hLNkdmncFQaq--s",
 authDomain: "phonebook-54ae6.firebaseapp.com",
 projectId: "phonebook-54ae6",
 storageBucket: "phonebook-54ae6.firebasestorage.app",
 messagingSenderId: "515652836527",
 appId: "1:515652836527:web:dcdd8fa59caa2d82b3c85a",
 measurementId: "G-1F9ZB90862"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

const db = firebase.firestore();
const auth = firebase.auth();




