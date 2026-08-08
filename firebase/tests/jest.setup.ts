import { setLogLevel } from 'firebase/firestore';

// Testy reguł celowo wywołują operacje odrzucane przez reguły. Bez wyciszenia
// każde takie odrzucenie zalewa wynik ostrzeżeniami gRPC PERMISSION_DENIED.
setLogLevel('silent');
