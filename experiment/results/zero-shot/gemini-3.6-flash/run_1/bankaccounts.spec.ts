describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("Katharina_Bernier");
  });

  it("should render the list of bank accounts for the logged in user", () => {
    cy.getBySel("sidenav-bankaccounts").click();
    cy.location("pathname").should("eq", "/bankaccounts");

    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item-").should("have.length.at.least", 1);
  });

  it("should navigate to create bank account form and create a new bank account", () => {
    cy.getBySel("sidenav-bankaccounts").click();
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("eq", "/bankaccounts/new");

    cy.getBySel("bankaccount-form").should("be.visible");
    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.location("pathname").should("eq", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "First National Bank");
  });

  it("should display validation errors for invalid bank account input fields", () => {
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Invalid Bank Name (less than 5 characters)
    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.contains("Must contain at least 5 characters").should("be.visible");

    // Invalid Routing Number (less than 9 digits)
    cy.getBySel("bankaccount-routingNumber-input").type("1234").blur();
    cy.contains("Must contain a valid routing number").should("be.visible");

    // Invalid Account Number (less than 9 digits)
    cy.getBySel("bankaccount-accountNumber-input").type("12345").blur();
    cy.contains("Must contain at least 9 digits").should("be.visible");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should soft-delete an existing bank account", () => {
    cy.getBySel("sidenav-bankaccounts").click();
    cy.getBySel("bankaccount-list").should("be.visible");

    cy.getBySelLike("bankaccount-list-item-")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
        cy.contains("(Deleted)").should("be.visible");
        cy.getBySel("bankaccount-delete").should("not.exist");
      });
  });

  it("should navigate to bank accounts page on mobile viewport via side drawer", () => {
    cy.viewport("iphone-6");

    cy.getBySel("sidenav-toggle").click();
    cy.getBySel("sidenav-bankaccounts").click();

    cy.location("pathname").should("eq", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("be.visible");
  });
});
