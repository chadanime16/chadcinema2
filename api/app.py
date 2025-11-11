from flask import Flask, request, jsonify
from flask_cors import CORS
import sqlite3
import jwt
import hashlib
import secrets
import random
import json
from datetime import datetime, timedelta
import os
from functools import wraps
import threading
import glob

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# Configuration
DATABASE_PATH = os.path.join(os.path.dirname(__file__), 'db.sqlite3')
JWT_SECRET = os.getenv('JWT_SECRET', 'kabhinakabhi892828u8u8uhhjsnjnuwhsuhsu2hiuwhkjb')

# Thread-local storage for database connections
local = threading.local()

# Word list for passphrase generation

def get_db():
    """Get database connection for current thread"""
    if not hasattr(local, 'db'):
        local.db = sqlite3.connect(DATABASE_PATH)
        local.db.row_factory = sqlite3.Row
    return local.db

def init_database():
    """Initialize the database with required tables"""
    conn = sqlite3.connect(DATABASE_PATH)
    cursor = conn.cursor()
    
    # Users table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            username TEXT UNIQUE NOT NULL,
            pin TEXT NOT NULL,
            profile_image TEXT,  -- New field for profile image URL
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            watchlist TEXT DEFAULT '[]',
            history TEXT DEFAULT '[]',
            preferences TEXT DEFAULT '{}'
        )
    ''')
    
    # Content table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS content (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            year TEXT,
            image TEXT,
            description TEXT,
            genres TEXT,
            cast TEXT,
            director TEXT,
            rating TEXT,
            duration TEXT,
            type TEXT DEFAULT 'movie',
            view_count INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            urls TEXT,
            download_links TEXT
        )
    ''')
    
    # Weekly assignments table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS weekly_assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            week TEXT NOT NULL,
            day TEXT NOT NULL,
            movie_id TEXT,
            series_id TEXT,
            FOREIGN KEY (movie_id) REFERENCES content (id),
            FOREIGN KEY (series_id) REFERENCES content (id)
        )
    ''')
    
    # Create indexes
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_content_title ON content(title)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_content_view_count ON content(view_count)')
    
    conn.commit()
    conn.close()


def hash_pin(pin):
    """Hash a pin for storing."""
    salt = secrets.token_hex(8)
    hashed_pin = hashlib.sha256((pin + salt).encode()).hexdigest()
    return f"{salt}${hashed_pin}"

def verify_pin(stored_pin, provided_pin):
    """Verify a stored pin against one provided by user"""
    try:
        salt, hashed_pin = stored_pin.split('$')
        return hashed_pin == hashlib.sha256((provided_pin + salt).encode()).hexdigest()
    except ValueError:
        return False

def generate_jwt(payload):
    """Generate JWT token"""
    payload['exp'] = datetime.utcnow() + timedelta(days=30)
    return jwt.encode(payload, JWT_SECRET, algorithm='HS256')

def verify_jwt(token):
    """Verify JWT token"""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        return payload
    except jwt.ExpiredSignatureError:
        raise Exception("Token expired")
    except jwt.InvalidTokenError:
        raise Exception("Invalid token")

def auth_required(f):
    """Decorator for routes that require authentication"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'error': 'No token provided'}), 401
        
        try:
            token = auth_header.split(' ')[1]
            payload = verify_jwt(token)
            request.user_id = payload['userId']
            request.username = payload['username']
            return f(*args, **kwargs)
        except Exception as e:
            return jsonify({'error': str(e)}), 401
    
    return decorated_function

def dict_from_row(row):
    """Convert sqlite3.Row to dictionary"""
    return dict(row) if row else None

def parse_json_field(value, default=None):
    """Parse JSON field from database"""
    if not value:
        return default or []
    try:
        return json.loads(value)
    except:
        return default or []

# Global weekly cache
weekly_cache = {
    'week': None,
    'assignments': None,
    'content_data': None
}

def load_all_content():
    """Load and merge all JSON files from the ./data/ folder."""
    content_data = []
    for file_path in glob.glob('./data/*.json'):
        with open(file_path, 'r') as f:
            content_data.extend(json.load(f))
    return content_data

def generate_weekly_assignments(content_data):
    """Generate weekly assignments based on content data."""
    assignments = {}
    genres_by_day = {
        'monday': ['Action', 'Thriller'],
        'tuesday': ['Comedy', 'Romance'],
        'wednesday': ['Drama', 'Mystery'],
        'thursday': ['Sci-Fi', 'Fantasy'],
        'friday': ['Horror', 'Thriller'],
        'saturday': ['Action', 'Adventure'],
        'sunday': ['Family', 'Animation']
    }

    for day, genres in genres_by_day.items():
        # Filter movies by genres, skip non-dict items
        movies = [
            item['id']
            for item in content_data
            if isinstance(item, dict)
            and item.get('type') == 'movie'
            and any(genre in item.get('genres', []) for genre in genres)
        ]
        assignments[day] = movies[:2]  # Assign 1-2 movies per day

    # Assign series only once for the week
    series = [
        item['id']
        for item in content_data
        if isinstance(item, dict) and item.get('type') == 'series'
    ]
    assignments['series'] = series[:3]  # Assign 2-3 series for the week

    return assignments

@app.route('/auth/signup', methods=['POST'])
def signup():
    try:
        data = request.get_json()
        email = data.get('email')
        username = data.get('username')
        pin = data.get('pin')
        profile_image = data.get('profile_image')
        
        if not email or not username or not pin:
            return jsonify({'error': 'Email, username and pin required'}), 400
        
        db = get_db()
        cursor = db.cursor()
        
        # Check if user already exists
        cursor.execute('SELECT id FROM users WHERE email = ? OR username = ?', (email, username))
        if cursor.fetchone():
            return jsonify({'error': 'User already exists'}), 409
        
        hashed_pin = hash_pin(pin)
        cursor.execute('''
            INSERT INTO users (email, username, pin, profile_image)
            VALUES (?, ?, ?, ?)
        ''', (email, username, hashed_pin, profile_image))
        
        db.commit()
        
        return jsonify({'success': True}), 201
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/auth/login', methods=['POST'])
def login():
    try:
        data = request.get_json()
        email = data.get('email')
        pin = data.get('pin')
        
        if not email or not pin:
            return jsonify({'error': 'Email and PIN required'}), 400
        
        db = get_db()
        cursor = db.cursor()
        cursor.execute('SELECT * FROM users WHERE email = ?', (email,))
        user = cursor.fetchone()
        
        if not user or not verify_pin(user['pin'], pin):
            return jsonify({'error': 'Invalid credentials'}), 401
        
        user_dict = dict_from_row(user)
        token = generate_jwt({
            'userId': str(user_dict['id']),
            'username': user_dict['username']
        })
        
        return jsonify({
            'user': {
                'id': str(user_dict['id']),
                'username': user_dict['username'],
                'email': user_dict['email'],
                'profile_image': user_dict.get('profile_image')
            },
            'token': token
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/auth/verify', methods=['GET'])
@auth_required
def verify_auth():
    try:
        db = get_db()
        cursor = db.cursor()
        cursor.execute('SELECT * FROM users WHERE id = ?', (request.user_id,))
        user = cursor.fetchone()
        
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        user_dict = dict_from_row(user)
        return jsonify({
            'id': str(user_dict['id']),
            'username': user_dict['username'],
            'email': user_dict['email'],
            'profile_image': user_dict.get('profile_image')
        }), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Content Routes
@app.route('/content/trending', methods=['GET'])
def get_trending():
    try:
        db = get_db()
        cursor = db.cursor()
        cursor.execute('''
            SELECT * FROM content 
            ORDER BY view_count DESC, created_at DESC 
            LIMIT 20
        ''')
        
        trending = cursor.fetchall()
        simplified_trending = []
        
        for item in trending:
            item_dict = dict_from_row(item)
            simplified_trending.append({
                'id': item_dict['id'],
                'title': item_dict['title'],
                'image': item_dict['image'],
                'link': f"movie/{item_dict['id']}",
                'genres': parse_json_field(item_dict['genres'], [])
            })
        
        return jsonify(simplified_trending), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/content/popular/<content_type>', methods=['GET'])
def get_popular(content_type):
    try:
        db = get_db()
        cursor = db.cursor()
        cursor.execute('''
            SELECT * FROM content 
            WHERE type = ? 
            ORDER BY view_count DESC 
            LIMIT 20
        ''', (content_type,))
        
        popular = cursor.fetchall()
        simplified_popular = []
        
        for item in popular:
            item_dict = dict_from_row(item)
            simplified_popular.append({
                'id': item_dict['id'],
                'title': item_dict['title'],
                'image': item_dict['image'],
                'link': f"movie/{item_dict['id']}",
                'genres': parse_json_field(item_dict['genres'], [])
            })
        
        return jsonify(simplified_popular), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/content/weekly/<day>', methods=['GET'])
def get_weekly_recommendations(day):
    try:
        # Only load assignments from DB, no auto-generation
        db = get_db()
        cursor = db.cursor()
        cursor.execute('SELECT * FROM weekly_assignments WHERE week = strftime("%W", "now") AND day = ?', (day,))
        assignments_db = cursor.fetchall()
        result = []
        for row in assignments_db:
            if row['movie_id']:
                result.append(row['movie_id'])
            if row['series_id']:
                result.append(row['series_id'])
        return jsonify(result), 200
    except Exception as e:
        import traceback
        print(f"Error in /content/weekly/{day}: {e}")
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/search', methods=['GET'])
def search_content():
    try:
        query = request.args.get('q', '')
        if not query:
            return jsonify([]), 200
        
        db = get_db()
        cursor = db.cursor()
        cursor.execute('''
            SELECT * FROM content 
            WHERE title LIKE ? OR genres LIKE ?
            LIMIT 50
        ''', (f'%{query}%', f'%{query}%'))
        
        results = cursor.fetchall()
        simplified_results = []
        
        for item in results:
            item_dict = dict_from_row(item)
            simplified_results.append({
                'id': item_dict['id'],
                'title': item_dict['title'],
                'image': item_dict['image'],
                'link': f"movie/{item_dict['id']}",
                'genres': parse_json_field(item_dict['genres'], [])
            })
        
        return jsonify(simplified_results), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# User Routes (require authentication)
@app.route('/user/watchlist', methods=['POST'])
@auth_required
def add_to_watchlist():
    try:
        data = request.get_json()
        movie_id = data.get('movieId')
        
        db = get_db()
        cursor = db.cursor()
        
        # Get current watchlist
        cursor.execute('SELECT watchlist FROM users WHERE id = ?', (request.user_id,))
        user = cursor.fetchone()
        
        if user:
            watchlist = parse_json_field(user['watchlist'], [])
            if movie_id not in watchlist:
                watchlist.append(movie_id)
                cursor.execute('UPDATE users SET watchlist = ? WHERE id = ?', 
                             (json.dumps(watchlist), request.user_id))
                db.commit()
        
        return jsonify({'success': True}), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/user/watchlist', methods=['DELETE'])
@auth_required
def remove_from_watchlist():
    try:
        data = request.get_json()
        movie_id = data.get('movieId')
        
        db = get_db()
        cursor = db.cursor()
        
        # Get current watchlist
        cursor.execute('SELECT watchlist FROM users WHERE id = ?', (request.user_id,))
        user = cursor.fetchone()
        
        if user:
            watchlist = parse_json_field(user['watchlist'], [])
            if movie_id in watchlist:
                watchlist.remove(movie_id)
                cursor.execute('UPDATE users SET watchlist = ? WHERE id = ?', 
                             (json.dumps(watchlist), request.user_id))
                db.commit()
        
        return jsonify({'success': True}), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/user/watchlist', methods=['GET'])
@auth_required
def get_user_watchlist():
    try:
        db = get_db()
        cursor = db.cursor()
        # Get user's watchlist
        cursor.execute('SELECT watchlist FROM users WHERE id = ?', (request.user_id,))
        user = cursor.fetchone()
        if not user:
            return jsonify([]), 200
        watchlist_ids = parse_json_field(user['watchlist'], [])
        print(f"Watchlist IDs for user {request.user_id}: {watchlist_ids}")  # Debug log
        return jsonify(watchlist_ids), 200
    except Exception as e:
        print(f"Watchlist error: {e}")  # Debug log
        return jsonify({'error': str(e)}), 500

@app.route('/user/track-view', methods=['POST'])
@auth_required
def track_view():
    try:
        data = request.get_json()
        movie_id = data.get('movieId')
        timestamp = data.get('timestamp')

        db = get_db()
        cursor = db.cursor()

        # Add to user history
        cursor.execute('SELECT history FROM users WHERE id = ?', (request.user_id,))
        user = cursor.fetchone()

        if user:
            history = parse_json_field(user['history'], [])
            history_item = {
                'movieId': movie_id,
                'timestamp': datetime.fromtimestamp(timestamp / 1000).isoformat(),
                'progress': 0
            }
            history.append(history_item)

            cursor.execute('UPDATE users SET history = ? WHERE id = ?', 
                         (json.dumps(history), request.user_id))

        db.commit()

        return jsonify({'success': True}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/user/history', methods=['GET'])
@auth_required
def get_user_history():
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute('SELECT history FROM users WHERE id = ?', (request.user_id,))
        user = cursor.fetchone()
        
        if not user:
            return jsonify([]), 200
        
        history = parse_json_field(user['history'], [])
        if not history:
            return jsonify([]), 200
        
        movie_ids = [h['movieId'] for h in history]
        placeholders = ','.join(['?' for _ in movie_ids])
        cursor.execute(f'SELECT * FROM content WHERE id IN ({placeholders})', movie_ids)
        
        movies = {}
        for row in cursor.fetchall():
            movie = dict_from_row(row)
            movie['genres'] = parse_json_field(movie['genres'], [])
            movie['cast'] = parse_json_field(movie['cast'], [])
            movies[movie['id']] = movie
        
        # Add progress information
        history_with_progress = []
        for history_item in history:
            movie_id = history_item['movieId']
            if movie_id in movies:
                movie = movies[movie_id].copy()
                movie['progress'] = history_item.get('progress', 0)
                movie['lastWatched'] = history_item.get('timestamp')
                history_with_progress.append(movie)
        
        return jsonify(history_with_progress), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/user/recommendations', methods=['GET'])
@auth_required
def get_recommendations():
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute('SELECT history FROM users WHERE id = ?', (request.user_id,))
        user = cursor.fetchone()
        
        if not user:
            return get_trending()
        
        history = parse_json_field(user['history'], [])
        if not history:
            return get_trending()
        
        # Get watched movie IDs and their genres
        movie_ids = [h['movieId'] for h in history]
        if not movie_ids:
            return get_trending()
        
        placeholders = ','.join(['?' for _ in movie_ids])
        cursor.execute(f'SELECT genres FROM content WHERE id IN ({placeholders})', movie_ids)
        
        # Collect all genres from watched movies
        watched_genres = []
        for row in cursor.fetchall():
            genres = parse_json_field(row['genres'], [])
            watched_genres.extend(genres)
        
        # Count genre frequency
        genre_counts = {}
        for genre in watched_genres:
            genre_counts[genre] = genre_counts.get(genre, 0) + 1
        
        # Get top 3 genres
        top_genres = sorted(genre_counts.items(), key=lambda x: x[1], reverse=True)[:3]
        top_genres = [genre for genre, count in top_genres]
        
        if not top_genres:
            return get_trending()
        
        # Find recommendations based on top genres, excluding watched movies
        genre_conditions = ' OR '.join(['genres LIKE ?' for _ in top_genres])
        genre_params = [f'%"{genre}"%' for genre in top_genres]
        
        exclude_conditions = ' AND '.join(['id != ?' for _ in movie_ids])
        query = f'''
            SELECT * FROM content 
            WHERE ({genre_conditions}) AND ({exclude_conditions})
            ORDER BY CAST(rating AS REAL) DESC, view_count DESC 
            LIMIT 20
        '''
        
        cursor.execute(query, genre_params + movie_ids)
        
        recommendations = []
        for row in cursor.fetchall():
            movie = dict_from_row(row)
            movie['genres'] = parse_json_field(movie['genres'], [])
            movie['cast'] = parse_json_field(movie['cast'], [])
            movie['urls'] = parse_json_field(movie['urls'], {{}})
            movie['download_links'] = parse_json_field(movie['download_links'], {{}})
            recommendations.append(movie)
        
        return jsonify(recommendations), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# Admin Weekly Editor Page
@app.route('/admin/weekly-editor', methods=['GET'])
def admin_weekly_editor():
    days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    return '''
    <html>
    <head>
        <title>Weekly Suggestions Editor</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 2rem; }
            label, select, input, button { margin: 0.5rem 0; }
            .success { color: green; }
            .error { color: red; }
            .assignment-row { margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid #eee; }
        </style>
        <script>
        let assignments = {};
        async function loadAssignments() {
            assignments = {};
            // Fetch generated assignments for each day
            const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            for (const day of days) {
                const res = await fetch('/content/weekly/' + day);
                assignments[day] = await res.json();
            }
            // Fetch generated series assignment
            const resSeries = await fetch('/content/weekly/series');
            assignments['series'] = await resSeries.json();
            // Fill all day rows
            for (const day of days) {
                document.getElementById(day + '_movie_ids').value = (assignments[day] || []).join(', ');
            }
            // Fill series row
            document.getElementById('series_ids').value = (assignments['series'] || []).join(', ');
            // Show all assignments
            let html = '';
            for (const day of days) {
                html += `<b>${day.charAt(0).toUpperCase() + day.slice(1)}</b>: ${(assignments[day] || []).join(', ')}<br>`;
            }
            html += `<b>Series</b>: ${(assignments['series'] || []).join(', ')}<br>`;
            document.getElementById('assignments').innerHTML = html;
        }
        async function updateAssignment(day) {
    const movie_ids = document.getElementById(day + '_movie_ids')?.value.split(',').map(x => x.trim()).filter(x => x);
    let series_ids = [];
    if (day === 'series') {
        series_ids = document.getElementById('series_ids')?.value.split(',').map(x => x.trim()).filter(x => x);
    }

    const res = await fetch('/admin/weekly-assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day, movie_ids, series_ids })
    });

    const result = await res.json();
    if (result.success) {
        document.getElementById('msg_' + day).textContent = 'Updated successfully!';
        document.getElementById('msg_' + day).className = 'success';
        loadAssignments();
    } else {
        document.getElementById('msg_' + day).textContent = 'Error: ' + (result.error || 'Unknown');
        document.getElementById('msg_' + day).className = 'error';
    }
}

        window.onload = loadAssignments;
        </script>
    </head>
    <body>
        <h2>Weekly Suggestions Editor</h2>
        <div>
            ''' + '\n'.join([f'<div class="assignment-row"><b>{d.title()}</b><br><label>Movie IDs (comma separated):</label><br><input id="{d}_movie_ids" type="text" size="50"><br><button onclick="updateAssignment(\'{d}\')">Update {d.title()}</button> <span id="msg_{d}"></span></div>' for d in days]) + '''
            <div class="assignment-row"><b>Series (for the week)</b><br>
                <label>Series IDs (comma separated):</label><br>
                <input id="series_ids" type="text" size="50"><br>
                <button onclick="updateAssignment('series')">Update Series</button> <span id="msg_series"></span>
            </div>
        </div>
        <h3>Current Weekly Assignments</h3>
        <div id="assignments" style="background:#f4f4f4; padding:1rem;"></div>
    </body>
    </html>
    '''


@app.route('/user/continue-watching', methods=['GET'])
@auth_required
def get_continue_watching():
    try:
        db = get_db()
        cursor = db.cursor()
        
        cursor.execute('SELECT history FROM users WHERE id = ?', (request.user_id,))
        user = cursor.fetchone()
        
        if not user:
            return jsonify([]), 200
        
        history = parse_json_field(user['history'], [])
        if not history:
            return jsonify([]), 200
        
        # Get recent items with progress < 90%
        recent_history = [h for h in history if h.get('progress', 0) < 90]
        recent_history.sort(key=lambda x: x.get('timestamp', ''), reverse=True)
        recent_history = recent_history[:10]
        
        if not recent_history:
            return jsonify([]), 200
        
        movie_ids = [h['movieId'] for h in recent_history]
        placeholders = ','.join(['?' for _ in movie_ids])
        cursor.execute(f'SELECT * FROM content WHERE id IN ({placeholders})', movie_ids)
        
        movies = {}
        for row in cursor.fetchall():
            movie = dict_from_row(row)
            movie['genres'] = parse_json_field(movie['genres'], [])
            movie['cast'] = parse_json_field(movie['cast'], [])
            movies[movie['id']] = movie
        
        continue_watching = []
        for history_item in recent_history:
            movie_id = history_item['movieId']
            if movie_id in movies:
                movie = movies[movie_id].copy()
                movie['progress'] = history_item.get('progress', 0)
                continue_watching.append(movie)
        
        return jsonify(continue_watching), 200
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Admin Routes
@app.route('/admin/weekly-assignments', methods=['GET'])
def get_admin_weekly_assignments():
    try:
        db = get_db()
        cursor = db.cursor()
        cursor.execute('SELECT * FROM weekly_assignments WHERE week = strftime("%W", "now")')
        assignments = cursor.fetchall()

        result = {{}}
        for row in assignments:
            day = row['day']
            if day not in result:
                result[day] = []
            if row['movie_id']:
                result[day].append(row['movie_id'])
            elif row['series_id']:
                result[day].append(row['series_id'])

        return jsonify(result), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


from datetime import datetime

@app.route('/admin/weekly-assignments', methods=['POST'])
def post_admin_weekly_assignments():
    try:
        data = request.get_json()
        day = data.get('day')
        movie_ids = data.get('movie_ids', [])
        series_ids = data.get('series_ids', [])

        db = get_db()
        cursor = db.cursor()

        # Clear existing assignments for the current week and given day
        cursor.execute('DELETE FROM weekly_assignments WHERE week = strftime("%W", "now") AND day = ?', (day,))

        if day == 'series':
            for sid in series_ids:
                if sid:
                    cursor.execute('''
                        INSERT INTO weekly_assignments (week, day, series_id)
                        VALUES (strftime("%W", "now"), ?, ?)
                    ''', (day, sid))
        else:
            for mid in movie_ids:
                if mid:
                    cursor.execute('''
                        INSERT INTO weekly_assignments (week, day, movie_id)
                        VALUES (strftime("%W", "now"), ?, ?)
                    ''', (day, mid))

        db.commit()

        # Safely update in-memory cache
        if 'week' not in weekly_cache or 'assignments' not in weekly_cache:
            weekly_cache['week'] = datetime.utcnow().strftime('%Y-%W')
            weekly_cache['assignments'] = {{}}

        if weekly_cache['week'] == datetime.utcnow().strftime('%Y-%W'):
            weekly_cache['assignments'][day] = series_ids if day == 'series' else movie_ids

        return jsonify({'success': True}), 200

    except Exception as e:
        return jsonify({'error': str(e)}), 500


# Health check endpoint
@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy', 'timestamp': datetime.utcnow().isoformat()}), 200

# Error handlers
@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    # Initialize database
    init_database()
    print("Database initialized successfully")
    
    app.run(debug=True, host='0.0.0.0', port=5000)