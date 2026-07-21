const bcrypt = require('bcrypt');
const User = require('../models/User');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

exports.register = async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2 || !emailPattern.test(email) || password.length < 6) {
      return res.status(400).json({
        message: 'Nom, adresse e-mail ou mot de passe invalide. Le mot de passe doit contenir au moins 6 caractères.',
      });
    }

    const existing = await User.findByEmail(email);
    if (existing) {
      return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash });
    req.session.user = user;

    return res.status(201).json({ message: 'Compte créé avec succès.', user });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'Cette adresse e-mail est déjà utilisée.' });
    }
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findByEmail(email);

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: 'Adresse e-mail ou mot de passe incorrect.' });
    }

    const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.user = safeUser;
      return res.json({ message: 'Connexion réussie.', user: safeUser });
    });
  } catch (error) {
    next(error);
  }
};

exports.logout = (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('voyageflow.sid');
    return res.json({ message: 'Déconnexion réussie.' });
  });
};

exports.me = (req, res) => {
  res.json({ user: req.session.user || null });
};
