const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const db = require('./db');

const app = express();


app.set('view engine', 'ejs');


app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
    secret: 'school-secret-key',
    resave: false,
    saveUninitialized: false
}));


function isAuthenticated(req, res, next) {

    if (req.session.loggedIn) {
        return next();
    }

    res.redirect('/login');
}



app.get('/login', (req, res) => {
    res.render('login');
});
function isTeacherAuthenticated(req, res, next) {

    if (req.session.teacherLoggedIn) {
        return next();
    }

    res.redirect('/teacher-login');
}


app.post('/login', (req, res) => {

    const { username, password } = req.body;

    db.query(
        'SELECT * FROM admins WHERE username = ? AND password = ?',
        [username, password],
        (err, results) => {

            if (err) throw err;

            if (results.length > 0) {

                req.session.loggedIn = true;
                req.session.admin = results[0].username;

                return res.redirect('/');
            }

            res.send(`
                <h2>❌ Invalid Username or Password</h2>
                <a href="/login">Try Again</a>
            `);

        }
    );

});



app.get('/logout', (req, res) => {

    req.session.destroy(() => {
        res.redirect('/login');
    });

});



app.get('/', isAuthenticated, (req, res) => {

    db.query(
        'SELECT * FROM students',
        (err, students) => {

            if (err) throw err;

            const totalStudents = students.length;

            const maleStudents =
                students.filter(
                    student => student.gender === 'Male'
                ).length;

            const femaleStudents =
                students.filter(
                    student => student.gender === 'Female'
                ).length;

            res.render('students', {
                students,
                totalStudents,
                maleStudents,
                femaleStudents,
                admin: req.session.admin
            });

        }
    );

});


app.post('/add-student', isAuthenticated, (req, res) => {

    const {
        fullname,
        admission_no,
        class_name,
        gender
    } = req.body;

    db.query(
        `INSERT INTO students
        (fullname, admission_no, class_name, gender)
        VALUES (?, ?, ?, ?)`,
        [fullname, admission_no, class_name, gender],
        (err) => {

            if (err) throw err;

            res.redirect('/');
        }
    );

});



app.get('/edit-student/:id', isAuthenticated, (req, res) => {

    const id = req.params.id;

    db.query(
        'SELECT * FROM students WHERE id = ?',
        [id],
        (err, results) => {

            if (err) throw err;

            res.render('edit-student', {
                student: results[0]
            });

        }
    );

});



app.post('/update-student/:id', isAuthenticated, (req, res) => {

    const id = req.params.id;

    const {
        fullname,
        admission_no,
        class_name,
        gender
    } = req.body;

    db.query(
        `UPDATE students
         SET fullname = ?,
             admission_no = ?,
             class_name = ?,
             gender = ?
         WHERE id = ?`,
        [
            fullname,
            admission_no,
            class_name,
            gender,
            id
        ],
        (err) => {

            if (err) throw err;

            res.redirect('/');
        }
    );

});



app.get('/delete-student/:id', isAuthenticated, (req, res) => {

    const id = req.params.id;

    db.query(
        'DELETE FROM students WHERE id = ?',
        [id],
        (err) => {

            if (err) throw err;

            res.redirect('/');
        }
    );

});



app.get('/profile', isAuthenticated, (req, res) => {

    const username = req.session.admin;

    db.query(
        'SELECT * FROM admins WHERE username = ?',
        [username],
        (err, results) => {

            if (err) throw err;

            if (results.length === 0) {
                return res.send('Admin not found');
            }

            res.render('profile', {
                admin: results[0]
            });

        }
    );

});



app.post('/update-profile', isAuthenticated, (req, res) => {

    const currentUsername = req.session.admin;

    const {
        username,
        password
    } = req.body;

    db.query(
        `UPDATE admins
         SET username = ?,
             password = ?
         WHERE username = ?`,
        [
            username,
            password,
            currentUsername
        ],
        (err) => {

            if (err) throw err;

            req.session.admin = username;

            res.redirect('/profile');

        }
    );

});



app.get('/teacher-login', (req, res) => {
    res.render('teacher-login');
});


app.post('/teacher-login', (req, res) => {

    const { username, password } = req.body;

    db.query(
        'SELECT * FROM teachers WHERE username = ? AND password = ?',
        [username, password],
        (err, results) => {

            if (err) throw err;

            if (results.length > 0) {

                req.session.teacherLoggedIn = true;
                req.session.teacher = results[0];

                return res.redirect('/teacher-dashboard');
            }

            res.send('❌ Invalid Teacher Login');

        }
    );

});



app.get('/teacher-dashboard', isTeacherAuthenticated, (req, res) => {

    const teacher = req.session.teacher;

    db.query(

        'SELECT * FROM classes WHERE teacher_id = ?',

        [teacher.id],

        (err, classResult) => {

            if (err) throw err;

            if (classResult.length === 0) {

                return res.render('teacher-dashboard', {
                    teacher,
                    classData: null,
                    students: []
                });

            }

            const classData = classResult[0];

            db.query(

                'SELECT * FROM students WHERE class_id = ?',

                [classData.id],

                (err, students) => {

                    if (err) throw err;

                    res.render('teacher-dashboard', {
                        teacher,
                        classData,
                        students
                    });

                }

            );

        }

    );

});

app.post('/add-teacher', isAuthenticated, (req, res) => {

    const {
        fullname,
        employee_no,
        subject,
        gender,
        username,
        password
    } = req.body;

    db.query(
        `INSERT INTO teachers
        (fullname, employee_no, subject, gender, username, password)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [
            fullname,
            employee_no,
            subject,
            gender,
            username,
            password
        ],
        (err) => {

            if (err) throw err;

            res.redirect('/teachers');

        }
    );

});
app.get('/teacher-logout', (req, res) => {

    req.session.teacherLoggedIn = false;

    req.session.teacher = null;

    res.redirect('/teacher-login');

});


app.get('/teachers', isAuthenticated, (req, res) => {

    db.query(
        'SELECT * FROM teachers',
        (err, teachers) => {

            if (err) throw err;

            res.render('teachers', {
                teachers,
                admin: req.session.admin
            });

        }
    );

});

app.get('/classes', isAuthenticated, (req, res) => {

    db.query(
        'SELECT * FROM classes',
        (err, classes) => {

            if (err) throw err;

            res.render('classes', {
                classes,
                admin: req.session.admin
            });

        }
    );

});


app.get('/classes', isAuthenticated, (req, res) => {

    db.query(
        'SELECT * FROM classes',
        (err, classes) => {

            if (err) throw err;

            res.render('classes', {
                classes,
                admin: req.session.admin
            });

        }
    );

});


app.post('/add-class', isAuthenticated, (req, res) => {

    const { class_name } = req.body;

    db.query(
        'INSERT INTO classes (class_name) VALUES (?)',
        [class_name],
        (err) => {

            if (err) throw err;

            res.redirect('/classes');

        }
    );

});


app.get('/assign-teacher', isAuthenticated, (req, res) => {

    db.query('SELECT * FROM teachers', (err, teachers) => {

        if (err) throw err;

        db.query('SELECT * FROM classes', (err, classes) => {

            if (err) throw err;

            res.render('assign-teacher', {
                teachers,
                classes,
                admin: req.session.admin
            });

        });

    });

});

app.get('/assign-teacher', isAuthenticated, (req, res) => {

    db.query('SELECT * FROM teachers', (err, teachers) => {

        if (err) throw err;

        db.query('SELECT * FROM classes', (err, classes) => {

            if (err) throw err;

            res.render('assign-teacher', {
                teachers,
                classes,
                admin: req.session.admin
            });

        });

    });

});



app.post('/assign-teacher', isAuthenticated, (req, res) => {

    const { teacher_id, class_id } = req.body;

    db.query(
        'SELECT fullname FROM teachers WHERE id = ?',
        [teacher_id],
        (err, teacher) => {

            if (err) throw err;

            db.query(
                `UPDATE classes
                 SET teacher_id = ?,
                     class_teacher = ?
                 WHERE id = ?`,
                [
                    teacher_id,
                    teacher[0].fullname,
                    class_id
                ],
                (err) => {

                    if (err) throw err;

                    res.redirect('/classes');

                }
            );

        }
    );

});


app.get('/assign-student', isAuthenticated, (req, res) => {

    db.query('SELECT * FROM students', (err, students) => {

        if (err) throw err;

        db.query('SELECT * FROM classes', (err, classes) => {

            if (err) throw err;

            res.render('assign-student', {
                students,
                classes,
                admin: req.session.admin
            });

        });

    });

});


app.post('/assign-student', isAuthenticated, (req, res) => {

    const { student_id, class_id } = req.body;

    db.query(
        'UPDATE students SET class_id = ? WHERE id = ?',
        [class_id, student_id],
        (err) => {

            if (err) throw err;

            res.redirect('/assign-student');

        }
    );

}); 


app.get('/enter-results', isTeacherAuthenticated, (req, res) => {

    const teacher = req.session.teacher;

    db.query(
        'SELECT * FROM classes WHERE teacher_id = ?',
        [teacher.id],
        (err, classResult) => {

            if (err) throw err;

            if (classResult.length === 0) {
                return res.send("No class assigned.");
            }

            const classData = classResult[0];

            db.query(
                'SELECT * FROM students WHERE class_id = ?',
                [classData.id],
                (err, students) => {

                    if (err) throw err;

                    res.render('enter-results', {
                        teacher,
                        classData,
                        students
                    });

                }
            );

        }
    );

});


app.listen(3000, () => {
    console.log('🚀 Server running on http://localhost:3000');
});