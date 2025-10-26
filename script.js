const QUESTIONS_PER_GAME = 10;
const TIME_PER_QUESTION = 60;
const MAX_SCORE = 100;
const STORAGE_KEY = 'setquest_leaderboard';

let playerName = '';
let score = 0;
let currentQuestionIndex = 0;
let timer;
let timeRemaining = TIME_PER_QUESTION;
let questions = [];
let gameActive = false;
let musicPlaying = false;

// --- Utility Functions ---

const getRandomElement = (arr) => arr[Math.floor(Math.random() * arr.length)];

const shuffleArray = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
};

const createRandomSet = (minSize = 3, maxSize = 6, maxVal = 15) => {
    const size = Math.floor(Math.random() * (maxSize - minSize + 1)) + minSize;
    const set = new Set();
    while (set.size < size) {
        set.add(Math.floor(Math.random() * maxVal) + 1);
    }
    return Array.from(set).sort((a, b) => a - b);
};

const setUnion = (setA, setB) => Array.from(new Set([...setA, ...setB])).sort((a, b) => a - b);

const setIntersection = (setA, setB) => setA.filter(x => setB.includes(x)).sort((a, b) => a - b);

const setToString = (set) => `{${set.join(', ')}}`;


// --- Leaderboard Functions ---

const getLeaderboard = () => {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
};

const saveScore = (name, finalScore, percentage) => {
    const leaderboard = getLeaderboard();
    const newEntry = {
        name: name,
        score: finalScore,
        percentage: percentage,
        date: new Date().toLocaleString()
    };
    leaderboard.push(newEntry);
    
    leaderboard.sort((a, b) => b.score - a.score);
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(leaderboard.slice(0, 50)));
};

const clearLeaderboard = () => {
    localStorage.removeItem(STORAGE_KEY);
};

const showLeaderboard = () => {
    clearInterval(timer); 
    const leaderboard = getLeaderboard();
    const tbody = document.getElementById('leaderboard-body');
    tbody.innerHTML = '';
    
    // Hide all game screens
    document.getElementById('start-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'none';
    document.getElementById('certificate-screen').style.display = 'none';
    document.getElementById('confirmation-modal').style.display = 'none';

    // Show leaderboard
    document.getElementById('leaderboard-screen').style.display = 'block';

    if (leaderboard.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4">No results yet! Be the first.</td></tr>';
        return;
    }

    leaderboard.forEach((entry, index) => {
        const row = tbody.insertRow();
        row.insertCell().textContent = index + 1; // Rank
        row.insertCell().textContent = entry.name;
        row.insertCell().textContent = `${entry.score} / ${MAX_SCORE}`;
        row.insertCell().textContent = `${entry.percentage}%`;
    });
};


// --- Question Bank Generator (No LaTeX symbols) ---
const generateQuestions = () => {
    let qBank = [];
    const addQuestion = (question) => qBank.push(question);
    const questionTypes = 5;

    for (let i = 0; i < QUESTIONS_PER_GAME; i++) {
        const type = i % questionTypes;

        switch (type) {
            case 0: // Union
                {
                    const A = createRandomSet();
                    const B = createRandomSet();
                    const union = setUnion(A, B);
                    const correct = setToString(union);

                    let options = [correct];
                    options.push(setToString(setIntersection(A, B)));
                    let variant = (union.length > 2) ? setToString(union.slice(0, union.length - 1)) : setToString([...union, 99]);
                    options.push(variant);
                    options.push(setToString(A));

                    addQuestion({
                        text: `Given Set A = ${setToString(A)} and Set B = ${setToString(B)}, what is A **Union** B (A $\cup$ B)?`,
                        answer: correct,
                        options: shuffleArray(options).slice(0, 4)
                    });
                }
                break;

            case 1: // Intersection
                {
                    const A = createRandomSet();
                    const B = createRandomSet(2, 5, 10);
                    const intersection = setIntersection(A, B);
                    const correct = setToString(intersection.length > 0 ? intersection : []);

                    let options = [correct];
                    options.push(setToString(setUnion(A, B)));
                    options.push(setToString(A));

                    if (intersection.length > 0) {
                        options.push(setToString(intersection.slice(0, intersection.length - 1)));
                    } else {
                        options.push(setToString([getRandomElement(A)]));
                    }

                    addQuestion({
                        text: `Given Set A = ${setToString(A)} and Set B = ${setToString(B)}, what is A **Intersection** B (A $\cap$ B)?`,
                        answer: correct,
                        options: shuffleArray(options).slice(0, 4)
                    });
                }
                break;

            case 2: // Belonging/Inclusion (Plain text description used)
                {
                    const A = createRandomSet(4, 7);
                    const element = getRandomElement(A);
                    const nonElement = Math.max(...A) + 1;
                    const properSubset = setToString(A.slice(0, 2));
                    
                    const nonSubsetElements = createRandomSet(2, 2, 20).filter(x => !A.includes(x));
                    const nonSubset = setToString([...A.slice(0, 1), nonSubsetElements[0]]);

                    const expressions = [
                        { q: `${element} is an **element of** A`, a: true, options: ['True', 'False'] },
                        { q: `${nonElement} is an **element of** A`, a: false, options: ['True', 'False'] },
                        { q: `${properSubset} is a **subset of** A`, a: true, options: ['True', 'False'] },
                        { q: `${nonSubset} is a **subset of** A`, a: false, options: ['True', 'False'] },
                    ];

                    const expression = getRandomElement(expressions);

                    addQuestion({
                        text: `Given Set A = ${setToString(A)}, is the following statement **True** or **False**? ${expression.q}`,
                        answer: expression.a ? 'True' : 'False',
                        options: expression.options
                    });
                }
                break;

            case 3: // Type of Set
                {
                    const types = [
                        { q: 'A = {x | x is a whole number greater than 10}', a: 'Infinite' },
                        { q: 'B = {days of the week}', a: 'Finite' },
                        { q: 'C = {x | x is an even prime number greater than 2}', a: 'Empty' },
                        { q: 'D = {planets in our solar system}', a: 'Finite' },
                    ];

                    const { q, a } = getRandomElement(types);

                    let options = ['Finite', 'Infinite', 'Empty', 'Singleton'];
                    options = options.filter(opt => opt !== a);
                    options = shuffleArray([a, ...options]).slice(0, 4);

                    addQuestion({
                        text: `What type of set is defined by: ${q}?`,
                        answer: a,
                        options: options
                    });
                }
                break;

            case 4: // Three Sets
                {
                    const A = createRandomSet(3, 5);
                    const B = createRandomSet(3, 5);
                    const C = createRandomSet(3, 5);

                    const operation = Math.random() < 0.5 ? 'Union' : 'Intersection';

                    let result;
                    if (operation === 'Union') {
                        result = setUnion(setUnion(A, B), C);
                    } else {
                        result = setIntersection(setIntersection(A, B), C);
                    }

                    const correct = setToString(result);

                    let options = [correct];
                    options.push(setToString(setUnion(A, B)));
                    options.push(setToString(setIntersection(B, C)));
                    options.push(setToString(A));

                    addQuestion({
                        text: `Given A=${setToString(A)}, B=${setToString(B)}, C=${setToString(C)}, what is A **${operation}** B **${operation}** C?`,
                        answer: correct,
                        options: shuffleArray(options).slice(0, 4)
                    });
                }
                break;
        }
    }
    questions = shuffleArray(qBank).slice(0, QUESTIONS_PER_GAME);
};


// --- Game Flow Functions ---

const playMusic = () => {
    const music = document.getElementById('background-music');
    if (!musicPlaying) {
        music.volume = 0.1;
        music.play().catch(e => console.log("Music play failed:", e));
        musicPlaying = true;
    }
};

const startGame = () => {
    playerName = document.getElementById('player-name').value.trim();
    if (!playerName) {
        alert('Please enter your name to start the game!');
        return;
    }

    playMusic();

    score = 0;
    currentQuestionIndex = 0;
    gameActive = true;
    generateQuestions();

    document.getElementById('start-screen').style.display = 'none';
    document.getElementById('certificate-screen').style.display = 'none';
    document.getElementById('leaderboard-screen').style.display = 'none';
    document.getElementById('game-screen').style.display = 'block';

    document.getElementById('score').textContent = score;
    loadQuestion();
};

const loadQuestion = () => {
    if (!gameActive) return;

    if (currentQuestionIndex >= QUESTIONS_PER_GAME) {
        endGame();
        return;
    }

    clearInterval(timer);
    timeRemaining = TIME_PER_QUESTION;
    document.getElementById('time').textContent = timeRemaining;
    startTimer();

    const q = questions[currentQuestionIndex];

    document.getElementById('current-q').textContent = currentQuestionIndex + 1;
    document.getElementById('question-text').innerHTML = q.text;

    const optionsContainer = document.getElementById('options-container');
    optionsContainer.innerHTML = '';

    q.options.forEach(option => {
        const button = document.createElement('button');
        button.classList.add('option-btn');
        button.textContent = option;
        button.onclick = () => checkAnswer(button, option, q.answer);
        optionsContainer.appendChild(button);
    });
};

const startTimer = () => {
    const dangerColor = getComputedStyle(document.documentElement).getPropertyValue('--danger-color').trim();
    
    timer = setInterval(() => {
        timeRemaining--;
        document.getElementById('time').textContent = timeRemaining;

        if (timeRemaining <= 10) {
            document.getElementById('time').parentElement.style.backgroundColor = dangerColor;
            document.getElementById('time').parentElement.style.animation = 'pulseCorrect 0.5s infinite';
        } else {
            document.getElementById('time').parentElement.style.backgroundColor = ''; 
            document.getElementById('time').parentElement.style.animation = 'none';
        }

        if (timeRemaining <= 0) {
            clearInterval(timer);
            handleTimeOut();
        }
    }, 1000);
};

const checkAnswer = (button, selectedOption, correctAnswer) => {
    clearInterval(timer);
    document.getElementById('time').parentElement.style.animation = 'none';

    document.querySelectorAll('.option-btn').forEach(btn => btn.disabled = true);

    if (selectedOption === correctAnswer) {
        button.classList.add('correct');
        score += Math.round(MAX_SCORE / QUESTIONS_PER_GAME);
        document.getElementById('score').textContent = score;
    } else {
        button.classList.add('incorrect');
        document.querySelectorAll('.option-btn').forEach(btn => {
            if (btn.textContent === correctAnswer) {
                btn.classList.add('correct');
            }
        });
    }

    setTimeout(() => {
        currentQuestionIndex++;
        loadQuestion();
    }, 1500);
};

const handleTimeOut = () => {
    const correctAnswer = questions[currentQuestionIndex].answer;
    document.querySelectorAll('.option-btn').forEach(btn => {
        btn.disabled = true;
        if (btn.textContent === correctAnswer) {
            btn.classList.add('correct');
        }
    });

    setTimeout(() => {
        currentQuestionIndex++;
        loadQuestion();
    }, 1500);
};

const generateEncouragement = () => {
    const finalScore = score;
    const percentage = Math.round((finalScore / MAX_SCORE) * 100);
    let message = '';
    let title = '';

    if (percentage >= 90) {
        title = "🎉 Phenomenal Achievement!";
        message = "Your understanding of **Set Theory** is exceptional! You mastered all the operations and concepts. Keep exploring the world of mathematics!";
    } else if (percentage >= 70) {
        title = "🌟 Excellent Work!";
        message = "Great job! You have a strong grasp of sets, union, and intersection. A little more practice, focusing on details like subsets, and you'll be a true master!";
    } else if (percentage >= 50) {
        title = "👍 Good Effort!";
        message = "You're on the right track! You understand the basics, but focus on the difference between **Belonging** and **Inclusion** to improve your score. Keep practicing!";
    } else {
        title = "🌱 Keep Learning!";
        message = "Every challenge is a chance to grow! Review the core concepts of **set operations** and **types of sets**. Don't give up—practice makes perfect!";
    }
    return { title, message, percentage };
};

const endGame = () => {
    gameActive = false;
    clearInterval(timer);
    
    const { title, message, percentage } = generateEncouragement();
    
    // Save the student's result
    saveScore(playerName, score, percentage);

    document.getElementById('game-screen').style.display = 'none';
    document.getElementById('cert-player-name').textContent = playerName;
    document.getElementById('cert-score-display').textContent = `${score} / ${MAX_SCORE} (${percentage}%)`;
    document.getElementById('cert-encouragement').innerHTML = `<strong>${title}</strong><br>${message}`;
    document.getElementById('certificate-screen').style.display = 'block';
};

// --- Exit Game Functions ---

const exitGameConfirmation = () => {
    // Only show confirmation if the game is active or we're on a results screen
    const isOnStart = document.getElementById('start-screen').style.display === 'block';
    if (isOnStart) {
        // If on the start screen, treat "Exit" as just resetting the name field
        resetGame(false); 
    } else {
        document.getElementById('confirmation-modal').style.display = 'flex';
    }
};

const hideConfirmationModal = () => {
    document.getElementById('confirmation-modal').style.display = 'none';
};

const exitGame = (shouldClearData = false) => {
    hideConfirmationModal();
    if (shouldClearData) {
        clearLeaderboard();
        alert("All leaderboard data has been erased.");
    }
    // Reset to start screen and clear player name
    resetGame(true); 
};

/**
 * Resets the game state and returns to the start screen.
 * @param {boolean} clearPlayerName - If true, clears the name input field.
 */
const resetGame = (clearPlayerName) => {
    gameActive = false;
    clearInterval(timer);
    document.getElementById('background-music').pause();
    document.getElementById('background-music').currentTime = 0;
    musicPlaying = false;

    // Reset all screen visibility to default (Start Screen)
    document.getElementById('start-screen').style.display = 'block';
    document.getElementById('game-screen').style.display = 'none';
    document.getElementById('certificate-screen').style.display = 'none';
    document.getElementById('leaderboard-screen').style.display = 'none';
    document.getElementById('confirmation-modal').style.display = 'none';
    
    // 1. Clear the Name Field (If requested)
    if (clearPlayerName) {
        document.getElementById('player-name').value = '';
    }
    
    // Reset game state variables
    playerName = '';
    score = 0;
    currentQuestionIndex = 0;
    timeRemaining = TIME_PER_QUESTION;
};

// Initial setup
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('game-screen').style.display = 'none';
    document.getElementById('certificate-screen').style.display = 'none';
    document.getElementById('leaderboard-screen').style.display = 'none';
    document.getElementById('confirmation-modal').style.display = 'none';
    document.getElementById('player-name').value = ''; // Ensure name field is empty on initial load
});