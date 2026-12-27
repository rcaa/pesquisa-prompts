describe("User Settings", () => {
  const { username, password } = { username: "johndoe", password: "password123" };

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate(username, password);
    cy.visit("/user/settings");
  });

  it("should render the user settings form with current user data", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", "John");
    cy.getBySel("user-settings-lastName-input").should("have.value", "Doe");
    cy.getBySel("user-settings-email-input").should("have.value", "johndoe@test.com");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "6175550123");
  });

  it("should update user profile details successfully", () => {
    const newFirstName = "Jane";
    const newLastName = "Smith";
    const newEmail = "jane.smith@test.com";
    const newPhone = "1234567890";

    cy.getBySel("user-settings-firstName-input").clear().type(newFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(newLastName);
    cy.getBySel("user-settings-email-input").clear().type(newEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(newPhone);

    cy.getBySel("user-settings-submit").click();

    // Verify the form reflects the changes
    cy.getBySel("user-settings-firstName-input").should("have.value", newFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", newLastName);
    cy.getBySel("user-settings-email-input").should("have.value", newEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", newPhone);
  });

  it("should show validation errors for invalid inputs", () => {
    // Test invalid email
    cy.getBySel("user-settings-email-input").clear().type("invalid-email");
    cy.getBySel("user-settings-submit").should("be.disabled");
    cy.contains("Must contain a valid email address").should("be.visible");

    // Test empty required field
    cy.getBySel("user-settings-firstName-input").clear();
    cy.getBySel("user-settings-submit").should("be.disabled");
    cy.contains("Enter a first name").should("be.visible");

    // Test invalid phone number
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc");
    cy.getBySel("user-settings-submit").should("be.disabled");
    cy.contains("Phone number is not valid").should("be.visible");
  });

  it("should persist changes across page reloads", () => {
    const updatedName = "UpdatedName";
    
    cy.getBySel("user-settings-firstName-input").clear().type(updatedName);
    cy.getBySel("user-settings-submit").click();
    
    cy.reload();
    
    cy.getBySel("user-settings-firstName-input").should("have.value", updatedName);
  });
});
